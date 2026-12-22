/**
 * NP5 families for ratio notation (Year 7, Proportional reasoning, taught from 9 February 2027).
 *
 * - np5.01-write-ratio (NP5.01): a comparison written as a : b. Shaded to unshaded squares of a grid (NOV 2019 3F Q6),
 *   two amounts from the words (MOCK SET 04 2F Q3 rods, 12 cm and 7 cm), three amounts, and the rest of a total. Every
 *   ratio is already in its simplest form (simplifying is NP5.02), so the order is the only thing to get right.
 * - np5.02-simplify-ratio (NP5.02): a ratio in its simplest form with a ratio table (two columns, ÷ the common factor
 *   beside the arrow): one small common factor (MOCK SET 05 2F Q2, 3 : 12), a larger one (NOV 2018 3F Q16, 450 g to 15 g),
 *   from a story (NOV 2024 2F Q9, 90 red and 150 yellow counters; JUN 2024 1F Q10, 24 cows and 36 sheep; MOCK SET 02 1F
 *   Q13, 100 boys and 120 girls) and in different units.
 * - np5.09-compare-ratio (NP5.09): comparisons as ratios. "times as many" and "half as many" (NOV 2022 3F Q12), three
 *   people linked by them (NOV 2022 3F Q12, 1 : 6 : 3), and whether two groups are in the same ratio (NOV 2021 1F Q12:
 *   Ann says the ratio of boys to girls is the same for both groups).
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { shapes } from "./np4-helpers";
import { cap, checkTemplate, starterOf, choice, F, gcd, h, line, np5Card, PEOPLE, ratio, ratioAnswer, step, sum, t, table, type Item } from "./np5-helpers";

const gcdAll = (xs: readonly number[]) => xs.reduce((g, x) => gcd(g, x), 0);
/** Divides out primes one at a time until none goes into every part (a second way to simplify). */
function cancelByPrimes(parts: readonly number[]): number[] {
  let out = [...parts];
  for (let p = 2; p <= Math.max(...out); p++) while (out.every((x) => x % p === 0)) out = out.map((x) => x / p);
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.01-write-ratio                                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

// [where, all of them, three groups (plural), the largest believable count of one group]
export const GROUPS = [
  ["In a bag", "counters", ["red counters", "blue counters", "green counters"], 30],
  ["In a club", "children", ["boys", "girls", "adults"], 30],
  ["In a car park", "vehicles", ["cars", "vans", "lorries"], 60],
  ["On a farm", "animals", ["cows", "sheep", "pigs"], 60],
  ["In a box of chocolates", "chocolates", ["milk chocolates", "dark chocolates", "white chocolates"], 20],
  ["In a pet shop", "animals", ["rabbits", "hamsters", "gerbils"], 20],
] as const;
// Lengths of two things, as MOCK SET 04 2F Q3 writes them: [thing, unit, longest].
const LENGTHS = [["Rod", "cm", 40], ["Ribbon", "cm", 90], ["Plank", "cm", 90], ["Path", "m", 40]] as const;

export type WriteValues = {
  level: number;
  /** level 1: unused; level 2: a GROUPS index, or 100 + a LENGTHS index; levels 3 and 4: a GROUPS index */
  ctx: number;
  /** level 1: shaded, unshaded; level 2: two amounts; level 3: three; level 4: the group given, the rest */
  amounts: number[];
  /** The order the question asks for the amounts in (indexes into amounts). */
  order: number[];
  /** Level 1: the grid and its shaded squares (reading order from the top left). */
  rows: number; cols: number; shaded: number[];
};

const writeAnswer = (v: WriteValues) => ratioAnswer(v.order.map((i) => v.amounts[i]));
const groupNames = (v: WriteValues) => (v.level === 1 ? ["shaded squares", "unshaded squares"] : v.ctx >= 100 ? [`${LENGTHS[v.ctx - 100][0]} A`, `${LENGTHS[v.ctx - 100][0]} B`] : GROUPS[v.ctx][2].slice(0, v.amounts.length));

export const writeRatio: QuestionFamily<WriteValues> = {
  id: "np5.01-write-ratio",
  version: 1,
  objective: "NP5.01",
  title: "Write a ratio",
  starterForm: true,
  levels: [
    { level: 1, name: "Shaded squares", adds: "Count the shaded and unshaded squares of a grid and write them in the order asked." },
    { level: 2, name: "From the words", adds: "Two amounts in a sentence: the ratio may ask for them in the other order." },
    { level: 3, name: "Three amounts", adds: "Three amounts a : b : c, in the order the question asks." },
    { level: 4, name: "The rest of a total", adds: "The total and one group are given: take away to find the rest, then write the ratio." },
  ],

  draw(r, level) {
    const base = { level, ctx: 0, rows: 0, cols: 0, shaded: [] as number[] };
    if (level === 1) {
      const rows = r.int(2, 4), cols = r.int(3, 6), n = rows * cols, k = r.int(1, n - 1);
      const shaded = r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k).sort((a, b) => a - b);
      return { ...base, rows, cols, shaded, amounts: [k, n - k], order: r.chance(0.5) ? [0, 1] : [1, 0] };
    }
    if (level === 2) {
      if (r.chance(0.3)) {
        const c = r.int(0, LENGTHS.length - 1), most = LENGTHS[c][2];
        return { ...base, ctx: 100 + c, amounts: [r.int(2, most), r.int(2, most)], order: r.chance(0.5) ? [0, 1] : [1, 0] };
      }
      const ctx = r.int(0, GROUPS.length - 1), most = GROUPS[ctx][3];
      return { ...base, ctx, amounts: [r.int(2, most), r.int(2, most)], order: r.chance(0.5) ? [0, 1] : [1, 0] };
    }
    const ctx = r.int(0, GROUPS.length - 1), most = GROUPS[ctx][3];
    // Every count at least 2, so every group's name is plural ("1 lorries" never prints).
    if (level === 3) return { ...base, ctx, amounts: [r.int(2, most), r.int(2, most), r.int(2, most)], order: r.shuffle([0, 1, 2]) };
    const total = r.int(12, 2 * most), a = r.int(2, total - 2);
    return { ...base, ctx, amounts: [a, total - a], order: r.chance(0.5) ? [0, 1] : [1, 0] };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.amounts.length !== (level === 3 ? 3 : 2) || v.order.length !== v.amounts.length) out.push(`Level ${level} has ${level === 3 ? 3 : 2} amounts.`);
    if (v.amounts.some((x) => !Number.isInteger(x) || x < 1)) out.push("Every amount is a whole number, at least 1.");
    if (gcdAll(v.amounts) !== 1) out.push("The ratio is already in its simplest form (simplifying is NP5.02).");
    if (new Set(v.amounts).size !== v.amounts.length) out.push("The amounts all differ, so the order matters.");
    if (level === 1) {
      const n = v.rows * v.cols;
      if (n < 6 || n > 24) out.push("A grid of 6 to 24 squares.");
      if (v.shaded.length !== v.amounts[0] || v.amounts[0] + v.amounts[1] !== n) out.push("The counts match the grid.");
    }
    if ((level === 2 || level === 3) && Math.min(...v.amounts) < 2) out.push("Each amount is at least 2 (the group names are plural).");
    if (level === 4 && Math.min(...v.amounts) < 3) out.push("Each group has at least 3.");
    return out;
  },

  answer: writeAnswer,

  // A second way: level 1 counts the grid's squares one at a time; level 4 takes the group given from the total; levels
  // 2 and 3 look each group up by its name in the order the question says it.
  check(v) {
    if (v.level === 1) {
      let shaded = 0, white = 0;
      for (let i = 0; i < v.rows * v.cols; i++) { if (v.shaded.includes(i)) shaded++; else white++; }
      return ratioAnswer(v.order.map((i) => [shaded, white][i]));
    }
    if (v.level === 4) {
      const total = sum(v.amounts), rest = total - v.amounts[0];
      return ratioAnswer(v.order.map((i) => (i === 0 ? v.amounts[0] : rest)));
    }
    const names = groupNames(v), byName = new Map(names.map((n, i) => [n, v.amounts[i]]));
    return ratioAnswer(v.order.map((i) => byName.get(names[i])!));
  },

  key: (v) => `${v.level}|${v.level === 1 ? `${v.rows}x${v.cols}:${v.shaded.join(",")}` : v.amounts.join(",")}|${v.order.join("")}`,
  features: (v): Features => ({ order: v.order.every((x, i) => x === i) ? "as given" : "changed", ...(v.level === 1 ? { squares: v.rows * v.cols } : v.level === 2 ? { context: v.ctx >= 100 ? "lengths" : "counts" } : {}) }),

  card(v, template) {
    const ans = writeAnswer(v);
    if (v.level === 1) {
      const [x, y] = v.order.map((i) => ["shaded", "unshaded"][i]);
      return np5Card(template, {
        ask: [...(starterOf(template) ? [] : [t("Here is a grid of squares.")]), shapes([{ type: "rectangle", columns: v.cols, rows: v.rows, cellMm: starterOf(template) ? { w: 6, h: 6 } : { w: 8, h: 8 }, shaded: v.shaded, answer: [] }]), t(`Write down the ratio of the number of ${x} squares to the number of ${y} squares.`)],
        lines: [line(String(v.amounts[0]), "", "Shaded squares:"), line(String(v.amounts[1]), "", "Unshaded squares:")],
        frame: [t("Count the shaded squares and the unshaded squares.")],
        answers: [line(ans)],
      });
    }
    if (v.ctx >= 100) {
      const [thing, unit] = LENGTHS[v.ctx - 100];
      const [x, y] = v.order.map((i) => ["**A**", "**B**"][i]);
      return np5Card(template, {
        ask: [t(`${thing} **A** has length ${v.amounts[0]} ${unit}. ${thing} **B** has length ${v.amounts[1]} ${unit}.`), t(`Write the length of ${thing.toLowerCase()} ${x} to the length of ${thing.toLowerCase()} ${y} as a ratio.`)],
        // The help lines follow the sentence (A, then B), so the pupil still puts them in the order asked.
        lines: [line(String(v.amounts[0]), ` ${unit}`, `${thing} A:`), line(String(v.amounts[1]), ` ${unit}`, `${thing} B:`)],
        frame: [t("Write the lengths in the order the question asks for them.")],
        answers: [line(ans)],
      });
    }
    const [where, all, groups] = GROUPS[v.ctx];
    const asked = v.order.map((i) => groups[i]);
    const ofEach = `Write down the ratio of the number of ${asked.slice(0, -1).join(" to the number of ")} to the number of ${asked[asked.length - 1]}.`;
    const order: Item[] = [t("Write the numbers in the order the question asks for them.")];
    if (v.level === 4) {
      const total = sum(v.amounts);
      return np5Card(template, {
        ask: [t(`There are ${total} ${all} ${where.replace(/^In/, "in").replace(/^On/, "on")}. ${v.amounts[0]} of the ${all} are ${groups[0]}. The rest are ${groups[1]}.`), t(ofEach)],
        lines: [line(String(v.amounts[1]), "", `${cap(groups[1])}:`)],
        frame: [t(`Work out how many ${groups[1]} there are first.`)],
        answers: [line(ans)],
      });
    }
    const listed = v.amounts.map((a, i) => `${a} ${groups[i]}`);
    return np5Card(template, {
      ask: [t(`${where} there are ${listed.slice(0, -1).join(", ")} and ${listed[listed.length - 1]}.`), t(ofEach)],
      // The help lines follow the sentence's order, not the order asked: putting them in order is the pupil's step.
      lines: v.amounts.map((a, i) => line(String(a), "", `${cap(groups[i])}:`)),
      frame: order,
      answers: [line(ans)],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.02-simplify-ratio                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// Level 4 units: [small unit, big unit, small units in one big unit, big amounts (in big units, as tenths), small step,
// the most of the small unit anyone writes (95p, not 175p)]
const UNITS = [
  ["cm", "m", 100, [10, 15, 20, 25, 30, 40, 50], 5, 95],
  ["g", "kg", 1000, [10, 15, 20, 25, 30, 40, 50], 50, 950],
  ["p", "£", 100, [10, 20, 30, 40, 50], 5, 95],
  ["minutes", "hours", 60, [10, 15, 20, 30, 40], 5, 55],
  ["ml", "litres", 1000, [10, 15, 20, 25, 30], 50, 950],
] as const;
const SMALL_K = [2, 3, 4, 5, 10] as const;
const LARGE_K = [6, 7, 8, 9, 12, 14, 15, 16, 18, 20, 24, 25] as const;

export type SimplifyValues = {
  level: number;
  /** The ratio in its simplest form, and the common factor (levels 1 to 3). */
  p: number; q: number; k: number;
  /** level 3: a GROUPS index; level 4: a UNITS index */
  ctx: number;
  /** level 4: the small amount, the big amount (in small units), and whether the big amount comes first */
  small: number; big: number; bigFirst: boolean;
};
/** The two amounts as written, in small units at level 4. */
const amountsOf = (v: SimplifyValues) => (v.level < 4 ? [v.p * v.k, v.q * v.k] : v.bigFirst ? [v.big, v.small] : [v.small, v.big]);
const simplestOf = (v: SimplifyValues) => {
  const [a, b] = amountsOf(v), g = gcd(a, b);
  return [a / g, b / g];
};
/** A level 4 amount as the question writes it: "45 minutes", "1.5 kg", "£2", "40p". */
function unitText(v: SimplifyValues, amount: number, big: boolean): string {
  const [s, b, per] = UNITS[v.ctx];
  if (!big) return s === "p" ? `${amount}p` : `${amount} ${s}`;
  const x = amount / per, xs = Number.isInteger(x) ? String(x) : x.toFixed(1);
  if (b === "£") return `£${xs}`;
  if (b === "hours" && x === 1) return "1 hour";
  if (b === "litres" && x === 1) return "1 litre";
  return `${xs} ${b}`;
}

export const simplifyRatio: QuestionFamily<SimplifyValues> = {
  id: "np5.02-simplify-ratio",
  version: 1,
  objective: "NP5.02",
  title: "Simplify a ratio",
  starterForm: true,
  levels: [
    { level: 1, name: "One small common factor", adds: "Both numbers divide by 2, 3, 4, 5 or 10: one step in the ratio table." },
    { level: 2, name: "A larger common factor", adds: "The highest common factor is 6 to 25: divide by it, or in steps until nothing else divides both." },
    { level: 3, name: "From a story", adds: "Two amounts in a sentence, up to 300: write them in the order asked, then simplify." },
    { level: 4, name: "Different units", adds: "Change both amounts to the smaller unit first (2 m = 200 cm), then simplify." },
  ],

  draw(r, level) {
    const base = { level, ctx: 0, small: 0, big: 0, bigFirst: false };
    if (level < 4) {
      const p = r.int(1, 9), q = r.int(1, 9);
      const k = level === 1 ? r.pick(SMALL_K) : level === 2 ? r.pick(LARGE_K) : 5 * r.int(1, 10);
      return { ...base, p, q, k, ctx: level === 3 ? r.int(0, GROUPS.length - 1) : 0 };
    }
    const ctx = r.int(0, UNITS.length - 1), [, , per, bigs, stepS, most] = UNITS[ctx];
    const big = (r.pick(bigs) * per) / 10;
    const small = stepS * r.int(1, Math.floor(Math.min(big - 1, most) / stepS));
    return { ...base, p: 0, q: 0, k: 0, ctx, small, big, bigFirst: r.chance(0.4) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const [a, b] = amountsOf(v), [p, q] = simplestOf(v);
    if (level < 4) {
      if (gcd(v.p, v.q) !== 1 || v.p === v.q) out.push("The simplest form has two different parts with no common factor.");
      if (level === 1 && !(SMALL_K as readonly number[]).includes(v.k)) out.push("Level 1 divides by 2, 3, 4, 5 or 10.");
      if (level === 2 && (!(LARGE_K as readonly number[]).includes(v.k) || Math.max(a, b) > 200)) out.push("Level 2's common factor is 6 to 25, the numbers at most 200.");
      if (level === 3 && (v.k < 5 || Math.max(a, b) > 300 || Math.max(a, b) < 20)) out.push("Level 3's amounts are 20 to 300.");
    } else {
      if (v.small >= v.big || v.small < 1) out.push("The small amount is less than the big amount.");
      if (gcd(a, b) < 2) out.push("The amounts have a common factor.");
      if (Math.max(p, q) > 12) out.push("The simplest form has parts up to 12.");
      if (v.small > UNITS[v.ctx][5]) out.push("The small amount is one people write in the small unit (95p, not 175p).");
      if (p === q) out.push("The parts differ.");
      if (v.small % UNITS[v.ctx][2] === 0) out.push("The small amount is not a whole number of the big unit.");
    }
    return out;
  },

  answer: (v) => ratioAnswer(simplestOf(v)),
  check: (v) => ratioAnswer(cancelByPrimes(amountsOf(v))),

  key: (v) => `${v.level}|${amountsOf(v).join(":")}|${v.level === 4 ? v.ctx : ""}`,
  features: (v): Features => {
    const [a, b] = amountsOf(v), g = gcd(a, b);
    return { factor: g <= 5 ? "up to 5" : g <= 12 ? "6 to 12" : "more than 12", ...(v.level === 4 ? { units: UNITS[v.ctx][1], first: v.bigFirst ? "big" : "small" } : {}) };
  },

  card(v, template) {
    const [a, b] = amountsOf(v), [p, q] = simplestOf(v);
    // At level 4 the amount changed into the small unit is the pupil's to work out, so it is hidden in the table too.
    const given = (x: number) => (v.level === 4 && x === v.big ? h(String(x)) : String(x));
    const tbl = (heads: string[]) => table(heads, [[given(a), given(b)], [h(String(p)), h(String(q))]], [h(step(F(a), F(p)))]);
    const answers = [line(ratioAnswer([p, q]))];
    if (v.level < 3)
      return np5Card(template, { ask: [t(`Write the ratio ${ratio([a, b])} in its simplest form.`)], table: tbl(["First", "Second"]), answers });
    if (v.level === 3) {
      const [where, , groups] = GROUPS[v.ctx];
      const [x, y] = [groups[0], groups[1]];
      return np5Card(template, {
        ask: [t(`${where} there are ${a} ${x} and ${b} ${y}.`), t(`Write down the ratio of the number of ${x} to the number of ${y}. Give your ratio in its simplest form.`)],
        table: tbl([cap(x.split(" ")[0]), cap(y.split(" ")[0])]),
        answers,
      });
    }
    const [s] = UNITS[v.ctx];
    const first = unitText(v, v.bigFirst ? v.big : v.small, v.bigFirst), second = unitText(v, v.bigFirst ? v.small : v.big, !v.bigFirst);
    return np5Card(template, {
      ask: [t(`Write ${first} to ${second} as a ratio in its simplest form.`)],
      // The unit change comes first, under the question: the table needs the changed amount.
      first: [line(String(v.big), s === "p" ? "p" : ` ${s}`, `${unitText(v, v.big, true)} =`)],
      table: tbl([s, s]),
      answers,
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.09-compare-ratio                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

const THINGS = ["sweets", "stickers", "marbles", "football cards", "badges"] as const;
const TIMES = ["", "", "twice", "3 times", "4 times", "5 times", "6 times", "7 times", "8 times", "9 times", "10 times"];
const PART = ["", "", "half", "a third", "a quarter"];
// Two groups compared (level 3): [the first group's name, the second's, the two groups, who says it, group words]
const PAIRS = [
  ["boys", "girls", "There are two drama groups in a school.", "Ann", "group"],
  ["red counters", "blue counters", "There are two bags of counters.", "Sam", "bag"],
  ["adults", "children", "Two coaches go on a school trip.", "Mia", "coach"],
  ["cats", "dogs", "There are two animal rescue centres in a town.", "Omar", "centre"],
] as const;

export type CompareValues = {
  level: number;
  thing: number; who: number[];
  /** level 1: how many times; level 2: B = m × A, and C from B by n */
  m: number; n: number;
  /** level 1: "times" (B has m times as many as A) or "part" (A has half as many as B); level 2: how C is linked to B */
  phrase: "times" | "part";
  /** level 1: A's amount first (true) or B's */
  aFirst: boolean;
  /** level 3: the pair, and the two groups' amounts */
  pair: number; g: number[];
};
const linked = (v: CompareValues) => [1, v.m, v.phrase === "times" ? v.m * v.n : v.m / v.n];
const sameRatio = (v: CompareValues) => v.g[0] * v.g[3] === v.g[1] * v.g[2];
const simple = (a: number, b: number) => ratioAnswer([a / gcd(a, b), b / gcd(a, b)]);
function compareAnswer(v: CompareValues): string {
  if (v.level === 1) return v.aFirst ? ratioAnswer([1, v.m]) : ratioAnswer([v.m, 1]);
  if (v.level === 2) return ratioAnswer(linked(v));
  return `${sameRatio(v) ? "Yes" : "No"}: ${simple(v.g[0], v.g[1])} and ${simple(v.g[2], v.g[3])}`;
}
/** A near ratio for a "No": another simplest form p : q close to the first. */
function nearRatio(r: Random, p: number, q: number): [number, number] | null {
  const options: [number, number][] = [];
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) if (gcd(a, b) === 1 && a !== b && a * q !== b * p && Math.abs(a / b - p / q) <= 0.25 * (p / q) && (a > b) === (p > q)) options.push([a, b]);
  return options.length ? r.pick(options) : null;
}

export const compareRatio: QuestionFamily<CompareValues> = {
  id: "np5.09-compare-ratio",
  version: 1,
  objective: "NP5.09",
  title: "Comparisons as ratios",
  starterForm: true,
  levels: [
    { level: 1, name: "Times as many", adds: "“6 times as many” or “half as many” as a ratio 1 : n, in the order asked." },
    { level: 2, name: "Three people", adds: "Two comparisons link three amounts: give the smallest 1 part, then write a : b : c." },
    { level: 3, name: "The same ratio?", adds: "Two groups: simplify both ratios and compare them to decide whether a claim is right." },
  ],

  draw(r, level) {
    const who = r.shuffle(PEOPLE.map((_, i) => i)).slice(0, 3);
    const base = { level, thing: r.int(0, THINGS.length - 1), who, m: 0, n: 0, phrase: "times" as const, aFirst: r.chance(0.5), pair: 0, g: [] as number[] };
    if (level === 1) {
      const phrase = r.chance(0.35) ? ("part" as const) : ("times" as const);
      return { ...base, phrase, m: phrase === "part" ? r.int(2, 4) : r.int(2, 10) };
    }
    if (level === 2) {
      const phrase = r.chance(0.5) ? ("part" as const) : ("times" as const);
      return { ...base, phrase, m: r.int(2, 9), n: phrase === "part" ? r.int(2, 4) : r.int(2, 3) };
    }
    const p = r.int(1, 9), q = r.int(1, 9);
    const yes = r.chance(0.5);
    const near = yes ? ([p, q] as [number, number]) : nearRatio(r, p, q);
    if (!near) return null;
    const k1 = r.int(2, 12), k2 = r.int(2, 12);
    return { ...base, pair: r.int(0, PAIRS.length - 1), g: [p * k1, q * k1, near[0] * k2, near[1] * k2] };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && (v.m < 2 || v.m > (v.phrase === "part" ? 4 : 10))) out.push("2 to 10 times as many, or half, a third or a quarter.");
    if (level === 2) {
      const [, b, c] = linked(v);
      if (!Number.isInteger(c) || c < 1) out.push("Every amount is a whole number of parts.");
      if (c === 1 || c === b) out.push("The three parts are all different.");
      if (c > 24) out.push("At most 24 parts.");
    }
    if (level === 3) {
      const [a, b, c, d] = v.g;
      if (gcd(a, b) < 2 || gcd(c, d) < 2) out.push("Both groups' ratios simplify.");
      if (a === c && b === d) out.push("The two groups differ.");
      if (a + b < 10 || a + b > 70 || c + d < 10 || c + d > 70) out.push("Each group has 10 to 70 in it.");
      if (a === b || c === d) out.push("No group has equal numbers.");
    }
    return out;
  },

  answer: compareAnswer,

  // A second way: level 1 gives A 12 of the things and works out B; level 2 gives A the lowest common amount and
  // simplifies the three amounts; level 3 cross-multiplies (first × fourth against second × third).
  check(v) {
    if (v.level === 1) {
      const a = 12, b = 12 * v.m;
      return v.aFirst ? simple(a, b) : simple(b, a);
    }
    if (v.level === 2) {
      const a = 12, b = a * v.m, c = v.phrase === "times" ? b * v.n : b / v.n;
      const g = gcdAll([a, b, c]);
      return ratioAnswer([a / g, b / g, c / g]);
    }
    const [a, b, c, d] = v.g;
    return `${a * d === b * c ? "Yes" : "No"}: ${ratioAnswer(cancelByPrimes([a, b]))} and ${ratioAnswer(cancelByPrimes([c, d]))}`;
  },

  key: (v) => `${v.level}|${v.level === 3 ? v.g.join(",") : `${v.m}|${v.n}|${v.phrase}|${v.level === 1 ? v.aFirst : ""}`}`,
  features: (v): Features => (v.level === 3 ? { same: sameRatio(v) ? "yes" : "no", pair: PAIRS[v.pair][0] } : { phrase: v.phrase, ...(v.level === 1 ? { order: v.aFirst ? "1 first" : "n first" } : {}) }),

  card(v, template) {
    const ans = compareAnswer(v);
    const [A, B, C] = v.who.map((i) => PEOPLE[i][0]);
    const thing = THINGS[v.thing];
    if (v.level === 1) {
      const said = v.phrase === "times" ? `${B} has ${TIMES[v.m]} as many ${thing} as ${A}.` : `${A} has ${PART[v.m]} as many ${thing} as ${B}.`;
      const [x, y] = v.aFirst ? [A, B] : [B, A];
      return np5Card(template, {
        ask: [t(said), t(`Write down the ratio of the number of ${thing} ${x} has to the number of ${thing} ${y} has.`)],
        lines: [t(`Give ${A} 1 part.`), line(String(v.m), " parts", `${B}:`)],
        frame: [t(`Who has more ${thing}? Give the other person 1 part.`)],
        // Labelled, so the parts above read as working and the ratio as the answer; the label names no one (the order is the pupil's).
        answers: [line(ans, "", "Ratio:")],
      });
    }
    if (v.level === 2) {
      const second = v.phrase === "times" ? `${C} has ${TIMES[v.n]} as many ${thing} as ${B}.` : `${C} has ${PART[v.n]} as many ${thing} as ${B}.`;
      const [, b, c] = linked(v);
      return np5Card(template, {
        // A starter slot is short: the same question, its last sentence as the ratio's names alone.
        ask: starterOf(template)
          ? [t(`${B} has ${TIMES[v.m]} as many ${thing} as ${A}. ${second}`), t(`Write down the ratio ${A} : ${B} : ${C}.`)]
          : [t(`${A}, ${B} and ${C} each have some ${thing}.`), t(`${B} has ${TIMES[v.m]} as many ${thing} as ${A}. ${second}`), t(`Write down the ratio of the number of ${thing} ${A} has to the number ${B} has to the number ${C} has.`)],
        lines: [t(`Give ${A} 1 part.`), line(String(b), " parts", `${B}:`), line(String(c), " parts", `${C}:`)],
        frame: [t(`Give ${A} 1 part first.`)],
        answers: [line(ans, "", "Ratio:")],
      });
    }
    const [x, y, intro, name, word] = PAIRS[v.pair];
    const [a, b, c, d] = v.g;
    return np5Card(template, {
      ask: [
        t(intro),
        t(`In one ${word} there are ${a} ${x} and ${b} ${y}. In the other ${word} there are ${c} ${x} and ${d} ${y}.`),
        t(`${name} says, “The ratio of the number of ${x} to the number of ${y} is the same for both ${word === "coach" ? "coaches" : `${word}s`}.”`),
        t(`Is ${name} correct? You must show how you get your answer.`),
      ],
      lines: [line(simple(a, b), "", `First ${word}:`), line(simple(c, d), "", `Other ${word}:`)],
      frame: [t("Write each ratio in its simplest form.")],
      answers: [choice(["Yes", "No"], sameRatio(v) ? 0 : 1), line(ans.replace(/^(Yes|No): /, ""), "", "Reason:")],
    });
  },
  checkTemplate,
};

export const NP5_RATIO = [writeRatio, simplifyRatio, compareRatio] as unknown as QuestionFamily<never>[];
