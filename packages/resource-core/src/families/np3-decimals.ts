/**
 * NP3 (Year 7, Checking, approximating and estimating) engine families for NP3.06, NP3.07 and NP3.10 (engine-first
 * NP3, 12 Dec 2026). Levels follow /mnt/project-files/a3-worksheets/NP3/UNIT-PLAN.md (cases, misconceptions, agreed
 * methods, think-backwards types); nothing from later units: no fractions, no arithmetic with a negative number
 * (NP3.10 midpoints stay at zero or above), no calculator.
 *
 * NP3.06 "Order a set of decimals with varying numbers of decimal places" (method: place-value columns, fill with
 * zeros to equal length; misconception: longer is larger, 0.125 > 0.5):
 * - np3.06-order-decimals    Write four decimals in order of size.
 * - np3.06-largest-smallest  Write down the largest (or smallest) number of four or five.
 * - np3.06-correct-order     Find the wrong step: a pupil ordered by "longer is larger"; write the correct order.
 * NP3.07 "Order a set of integers and decimals" (method: number line, then place value; misconception: −0.5 < −1.2):
 * - np3.07-order-mixed       Write four integers and decimals (negatives too) in order, with a number line.
 * - np3.07-largest-smallest  Write down the largest (or smallest) of five integers and decimals.
 * - np3.07-missing-number    Missing piece: the integer, or the one-decimal-place number, that fits in an ordered list.
 * NP3.10 "Find the midpoint of two numbers by finding the mean" (method: add and halve, check on a number line;
 * misconception: halves only the second number):
 * - np3.10-midpoint          The number halfway between two numbers.
 * - np3.10-midpoint-line     The number halfway between two arrows on a number line (number line tool).
 * - np3.10-other-end         Think backwards: one end and the midpoint given, find the other end.
 *
 * Card form (a4-helpers.ts pattern). The template carries options only:
 * - `help`: "full" (the default: the place-value table with the digits in and the zeros to fill; the number line in
 *   tenths; the add and halve steps), "frame" (the same frame emptier: the table with every digit to write; a number
 *   line in ones; the steps with their numbers to fill) or "none" (no help; working space where the question needs it).
 * - `form`: "card" (the default) or "part" (the first text item holds only the numbers, for parts a), b), c) under one
 *   instruction). np3.06-correct-order, np3.07-missing-number and np3.10-other-end keep their whole wording in both.
 * The values, key and answer of a seed never change with `help` or `form`.
 *
 * Numbers are held exactly as whole thousandths (`t`) with the number of decimal places they are written with (`dp`),
 * so 0.30 (written with a trailing zero) and 0.3 are the same value written two ways. Negatives print a true minus (−).
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { create as createLine, metrics as lineMetrics, position as linePosition } from "../../../number-line-core/src/index";
import { NB, answerLine, checkA4Template, formOf, helpOf, starterOf, text, working, type Help } from "./a4-helpers";
import { diagram } from "./gm8-helpers";

type Item = Card["items"][number];
type Cell = { text: string; state: "supplied" | "hidden" };
const MINUS = "−";

/* ------------------------------------------------------------------------------------------------------------ */
/* Numbers                                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

/** A number as written: its value in thousandths and how many decimal places it is written with. */
export type Num = { t: number; dp: number };

/** The fewest decimal places that show t thousandths (0 to 3). */
export function minDp(t: number): number {
  const a = Math.abs(t);
  if (a % 1000 === 0) return 0;
  if (a % 100 === 0) return 1;
  if (a % 10 === 0) return 2;
  return 3;
}
/** t thousandths written with dp decimal places (at least the fewest it needs), with a true minus. */
export function fmt(t: number, dp = minDp(t)): string {
  if (dp < minDp(t)) throw new Error(`${t} thousandths needs ${minDp(t)} decimal places.`);
  const a = Math.abs(t);
  const whole = Math.floor(a / 1000);
  const digits = String(a % 1000).padStart(3, "0").slice(0, dp);
  return `${t < 0 ? MINUS : ""}${whole}${dp ? `.${digits}` : ""}`;
}
const show = (n: Num) => fmt(n.t, n.dp);
/** The same number in the number line tool's plain form ("-1.25"). */
const plain = (t: number) => fmt(t).replace(MINUS, "-");
const mk = (t: number, dp = minDp(t)): Num => ({ t, dp });

/** A written number read back by place value: sign, whole part and its decimal digits, filled with zeros to 3 places. */
function columns(s: string): { neg: boolean; whole: number; dec: string } {
  const neg = s.startsWith(MINUS);
  const [w, d = ""] = (neg ? s.slice(1) : s).split(".");
  return { neg, whole: Number(w), dec: d.padEnd(3, "0") };
}
/** Place-value comparison of two written numbers (the check's way): sign, then whole part, then column by column. */
function compareColumns(a: string, b: string): number {
  const x = columns(a), y = columns(b);
  if (x.neg !== y.neg) {
    // Zero written without a sign sits between: −0 never prints, so a negative is always below a non-negative.
    return x.neg ? -1 : 1;
  }
  let c = x.whole - y.whole;
  for (let i = 0; c === 0 && i < 3; i++) c = Number(x.dec[i]) - Number(y.dec[i]);
  return x.neg ? -c : c;
}
const sortedByValue = (nums: readonly Num[], way: "up" | "down") => [...nums].sort((a, b) => (way === "up" ? a.t - b.t : b.t - a.t)).map(show);
const sortedByColumns = (nums: readonly Num[], way: "up" | "down") =>
  nums.map(show).sort((a, b) => (way === "up" ? compareColumns(a, b) : compareColumns(b, a)));
const distinctValues = (nums: readonly Num[]) => new Set(nums.map((n) => n.t)).size === nums.length;
const inOrder = (nums: readonly Num[]) => nums.every((n, i) => i === 0 || n.t > nums[i - 1].t) || nums.every((n, i) => i === 0 || n.t < nums[i - 1].t);
/** "Longer is larger": the decimal digits read as a whole number (0.125 -> 125 > 0.5 -> 5), the whole part first. */
const longerIsLarger = (n: Num) => {
  const c = columns(show(n));
  return [c.whole, Number(show(n).split(".")[1] ?? "0")] as const;
};
const misOrder = (a: Num, b: Num) => {
  const x = longerIsLarger(a), y = longerIsLarger(b);
  return x[0] - y[0] || x[1] - y[1];
};
/** A random decimal with whole part w and exactly dp decimal places (its last digit not 0). */
function decimal(r: Random, w: number, dp: number): Num {
  const unit = 10 ** (3 - dp);
  let d = 0;
  while (d === 0 || (d * unit) % (unit * 10) === 0) d = r.int(1, 10 ** dp - 1);
  return mk(w * 1000 + d * unit, dp);
}
const pickWay = (r: Random): "up" | "down" => (r.chance(0.7) ? "up" : "down");
const spread = (nums: readonly Num[]) => nums.map(show).join(`${NB}${NB}${NB}${NB}`);
const listed = (strs: readonly string[]) => strs.join(", ");

/* ------------------------------------------------------------------------------------------------------------ */
/* Card pieces                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

const cell = (t: string, hide: boolean): Cell => ({ text: t, state: hide ? "hidden" : "supplied" });
const table = (columns: string[], rows: Cell[][]): Item => ({ type: "table", columns, rows }) as unknown as Item;
const PLACES = ["0.1", "0.01", "0.001"];

/**
 * The place-value table (NP3.06 method). Columns headed by their place values, 1 . 0.1 0.01 0.001 (the words Ones,
 * Tenths, Hundredths, Thousandths need 96 mm, wider than a booklet column, and single-letter headings print as maths
 * letters), as many decimal places as the longest number needs, one row a number in the list's order. "full" prints each digit as written and leaves the zeros that fill the shorter numbers to
 * write (answers copy); "frame" leaves every digit to write.
 */
function placeTable(nums: readonly Num[], help: Help): Item {
  const places = Math.max(...nums.map((n) => n.dp));
  const rows = nums.map((n) => {
    const c = columns(show(n));
    const digits = PLACES.slice(0, places).map((_, i) => cell(c.dec[i], help === "frame" || i >= n.dp));
    return [cell(String(c.whole), help === "frame"), cell(".", false), ...digits];
  });
  return table(["1", ".", ...PLACES.slice(0, places)], rows);
}
/** One answer frame of four short blanks for an ordered list. */
const orderFrame = (order: readonly string[]): Item =>
  ({ type: "answerLine", prefix: "", suffix: "", answer: "", inline: false, blanks: order.map((a) => ({ before: "", answer: a })) }) as unknown as Item;
/** The answer boxes: in a silent starter's narrow slot, two rows (the order reads on from row to row). */
const orderFrames = (order: readonly string[], template?: Card): Item[] => {
  const half = Math.ceil(order.length / 2);
  return starterOf(template) && order.length >= 4 ? [orderFrame(order.slice(0, half)), orderFrame(order.slice(half))] : [orderFrame(order)];
};
const SMALLEST_FIRST = "Write these numbers in order of size. Start with the smallest number.";
const LARGEST_FIRST = "Write these numbers in order of size. Start with the largest number.";

/** A number line from the number line tool: whole numbers labelled, ticks every `step`. */
function numberLine(min: number, max: number, step: "0.1" | "1", markers?: { id: string; value: number; label: string }[], labelEvery?: number, stepText?: string): Item {
  const spec: Record<string, unknown> = {
    axis: { minimum: plain(min), maximum: plain(max), step: stepText ?? step, labelEvery: labelEvery ?? (step === "0.1" ? 10 : 1), variable: "" },
    widthCm: 8.5,
  };
  if (markers) spec.markers = markers.map((m) => ({ id: m.id, value: plain(m.value), label: m.label }));
  return diagram("number-line", spec);
}

const checkTemplate = (template?: Card) => checkA4Template(template);

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.06-order-decimals                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

export type OrderDecValues = { nums: Num[]; way: "up" | "down" };

/** Some number with more decimal places is smaller than one with fewer (the "longer is larger" trap). */
const hasLengthTrap = (nums: readonly Num[]) => nums.some((a) => nums.some((b) => a.dp > b.dp && a.t < b.t && Math.floor(a.t / 1000) === Math.floor(b.t / 1000)));
const zeroTenths = (n: Num) => n.dp >= 2 && columns(show(n)).dec[0] === "0";

function drawDecimals(r: Random, level: number, count: number): Num[] {
  if (level === 1) {
    const w = r.int(0, 9);
    return Array.from({ length: count }, (_, i) => decimal(r, w, i < 2 ? i + 1 : r.int(1, 2)));
  }
  if (level === 2) {
    const w = r.int(0, 7), w2 = w + r.int(1, 2);
    return Array.from({ length: count }, (_, i) => decimal(r, i % 2 ? w2 : w, i < 2 ? 1 + (i % 2) : r.int(1, 2)));
  }
  if (level === 3) {
    // A zero as a place holder (3.05, 3.045) and a number written with a trailing zero (3.40).
    const w = r.int(0, 9);
    const nums = [decimal(r, w, r.int(1, 2)), decimal(r, w, r.int(1, 3))];
    const z = r.int(2, 3);
    nums.push(mk(w * 1000 + r.int(1, z === 2 ? 9 : 99) * 10 ** (3 - z), z));
    const trailing = decimal(r, w, r.int(1, 2));
    nums.push(mk(trailing.t, trailing.dp + 1));
    while (nums.length < count) nums.push(decimal(r, w, r.int(1, 3)));
    return r.shuffle(nums);
  }
  // Level 4: 3 dp against 1 dp, whole parts the same or one apart.
  const w = r.int(0, 8), w2 = r.chance(0.5) ? w : w + 1;
  const nums = [decimal(r, w, 3), decimal(r, w, 1), decimal(r, w2, r.int(1, 3))];
  while (nums.length < count) nums.push(decimal(r, r.pick([w, w2]), r.int(1, 3)));
  return r.shuffle(nums);
}
function decimalProblems(nums: readonly Num[], level: number): string[] {
  const out: string[] = [];
  if (!distinctValues(nums)) out.push("The numbers have different values.");
  if (nums.some((n) => n.t <= 0 || n.t >= 10000)) out.push("NP3.06 numbers are positive with one whole-number digit.");
  if (!hasLengthTrap(nums)) out.push("A number with more decimal places is smaller than one with fewer (longer is not larger).");
  const dps = new Set(nums.map((n) => n.dp));
  if (dps.size < 2) out.push("The numbers have different numbers of decimal places.");
  const wholes = new Set(nums.map((n) => Math.floor(n.t / 1000)));
  if (level <= 2 && nums.some((n) => n.dp > 2)) out.push("Levels 1 and 2 use 1 and 2 decimal places.");
  if (level === 1 && wholes.size !== 1) out.push("Level 1 numbers share their whole number.");
  if (level === 2 && (wholes.size < 2 || wholes.size === nums.length)) out.push("Level 2 has two whole numbers, each more than once.");
  if (level === 3) {
    if (!nums.some(zeroTenths)) out.push("Level 3 has a zero as a place holder in the tenths.");
    if (!nums.some((n) => n.dp > minDp(n.t))) out.push("Level 3 has a number written with a trailing zero.");
  }
  if (level !== 3 && nums.some((n) => n.dp > minDp(n.t))) out.push("Only level 3 writes trailing zeros.");
  if (level === 4 && !nums.some((a) => a.dp === 3 && nums.some((b) => b.dp === 1 && a.t < b.t))) out.push("Level 4 has a 3 dp number smaller than a 1 dp number.");
  return out;
}

export const orderDecimals: QuestionFamily<OrderDecValues> = {
  id: "np3.06-order-decimals",
  version: 1,
  objective: "NP3.06",
  title: "Order decimals with different numbers of decimal places",
  starterForm: true,
  levels: [
    { level: 1, name: "Same whole number", adds: "Four decimals with the same whole number, 1 and 2 decimal places: 0.4 is bigger than 0.35." },
    { level: 2, name: "Different whole numbers", adds: "Two whole numbers: order by the whole number first, then the decimal places." },
    { level: 3, name: "Zeros in the number", adds: "A zero as a place holder (3.05) and a number written with a trailing zero (3.40)." },
    { level: 4, name: "3 dp against 1 dp", adds: "Up to 3 decimal places: a 3 dp number smaller than a 1 dp one (0.125 < 0.5)." },
  ],
  draw: (r, level) => ({ nums: drawDecimals(r, level, 4), way: pickWay(r) }),
  problems(v, level) {
    const out = decimalProblems(v.nums, level);
    if (inOrder(v.nums)) out.push("The numbers are not already in order.");
    return out;
  },
  answer: (v) => listed(sortedByValue(v.nums, v.way)),
  // A second way: fill each number with zeros to 3 places and compare the columns from the left.
  check: (v) => listed(sortedByColumns(v.nums, v.way)),
  key: (v) => `${v.nums.map(show).sort().join(",")}|${v.way}`,
  features: (v) => ({ way: v.way, places: Math.max(...v.nums.map((n) => n.dp)), wholes: new Set(v.nums.map((n) => Math.floor(n.t / 1000))).size }),
  card(v, template) {
    const help = helpOf(template), items: Item[] = [];
    if (formOf(template) === "card") items.push(text(v.way === "up" ? SMALLEST_FIRST : LARGEST_FIRST));
    items.push(text(spread(v.nums)));
    if (help !== "none") items.push(placeTable(v.nums, help));
    items.push(...orderFrames(sortedByValue(v.nums, v.way), template));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.06-largest-smallest                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

export type ExtremeDecValues = { nums: Num[]; ask: "largest" | "smallest" };

const extremeBy = (nums: readonly Num[], ask: "largest" | "smallest", cmp: (a: Num, b: Num) => number) =>
  [...nums].sort((a, b) => (ask === "largest" ? cmp(b, a) : cmp(a, b)))[0];

export const largestSmallestDecimal: QuestionFamily<ExtremeDecValues> = {
  id: "np3.06-largest-smallest",
  version: 1,
  objective: "NP3.06",
  title: "The largest or smallest decimal",
  levels: [
    { level: 1, name: "Tenths and hundredths", adds: "Four decimals with the same whole number, 1 and 2 decimal places." },
    { level: 2, name: "Up to 3 dp", adds: "Five decimals with up to 3 decimal places, one or two whole numbers." },
    { level: 3, name: "Zeros as place holders", adds: "Five numbers under 1 such as 0.07, 0.7 and 0.707: zeros hold the places." },
  ],
  draw(r, level) {
    const ask = r.pick(["largest", "smallest"] as const);
    if (level === 1) return { nums: drawDecimals(r, 1, 4), ask };
    if (level === 2) {
      const w = r.int(0, 8), w2 = r.chance(0.5) ? w : w + 1;
      return { nums: [decimal(r, w, 3), decimal(r, w, 1), ...Array.from({ length: 3 }, () => decimal(r, r.pick([w, w2]), r.int(1, 3)))], ask };
    }
    const digits = [r.int(1, 9), r.int(1, 9)];
    const make = () => {
      const dp = r.int(1, 3);
      let t = 0;
      for (let i = 0; i < dp; i++) t = t * 10 + (r.chance(0.4) ? 0 : r.pick(digits));
      return t % 10 === 0 ? null : mk(t * 10 ** (3 - dp), dp);
    };
    const nums: Num[] = [];
    for (let k = 0; k < 30 && nums.length < 5; k++) { const n = make(); if (n) nums.push(n); }
    return nums.length === 5 ? { nums, ask } : null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (!distinctValues(v.nums)) out.push("The numbers have different values.");
    if (v.nums.some((n) => n.dp > minDp(n.t))) out.push("No trailing zeros.");
    if (v.nums.length !== (level === 1 ? 4 : 5)) out.push("Level 1 has four numbers, levels 2 and 3 five.");
    if (level === 1 && v.nums.some((n) => n.dp > 2)) out.push("Level 1 uses 1 and 2 decimal places.");
    if (level === 1 && new Set(v.nums.map((n) => Math.floor(n.t / 1000))).size !== 1) out.push("Level 1 numbers share their whole number.");
    if (new Set(v.nums.map((n) => n.dp)).size < 2) out.push("The numbers have different numbers of decimal places.");
    if (level === 3) {
      if (v.nums.some((n) => n.t >= 1000)) out.push("Level 3 numbers are under 1.");
      if (v.nums.filter(zeroTenths).length < 2) out.push("Level 3 has at least two numbers with a zero in the tenths.");
    }
    if (extremeBy(v.nums, v.ask, misOrder).t === extremeBy(v.nums, v.ask, (a, b) => a.t - b.t).t) out.push("Longer is larger gives a different answer.");
    return out;
  },
  answer: (v) => show(extremeBy(v.nums, v.ask, (a, b) => a.t - b.t)),
  check: (v) => v.nums.map(show).sort((a, b) => (v.ask === "largest" ? compareColumns(b, a) : compareColumns(a, b)))[0],
  key: (v) => `${v.nums.map(show).sort().join(",")}|${v.ask}`,
  features: (v) => ({ ask: v.ask, places: Math.max(...v.nums.map((n) => n.dp)) }),
  card(v, template) {
    const help = helpOf(template), items: Item[] = [];
    const ask = `Write down the ${v.ask} number.`;
    items.push(text(formOf(template) === "card" ? `Here are some numbers. ${ask}` : ask));
    items.push(text(spread(v.nums)));
    if (help !== "none") items.push(placeTable(v.nums, help));
    items.push(answerLine(largestSmallestDecimal.answer(v)));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.06-correct-order (find the wrong step)                                                                   */
/* ------------------------------------------------------------------------------------------------------------ */

const NAMES = ["Kai", "Amara", "Ben", "Priya", "Sam", "Leah", "Omar", "Ella"] as const;
export type CorrectOrderValues = { nums: Num[]; name: number };
/** The pupil's list: smallest first by "longer is larger" (the whole number, then the decimal digits as a whole number). */
const pupilOrder = (nums: readonly Num[]) => [...nums].sort(misOrder).map(show);

export const correctOrder: QuestionFamily<CorrectOrderValues> = {
  id: "np3.06-correct-order",
  version: 1,
  objective: "NP3.06",
  title: "Find the mistake in an order of decimals",
  starterForm: true,
  levels: [
    { level: 1, name: "Same whole number", adds: "Four decimals with 1 and 2 decimal places put in order as if longer is larger." },
    { level: 2, name: "Up to 3 dp", adds: "Up to 3 decimal places, the same whole number." },
    { level: 3, name: "Different whole numbers", adds: "Up to 3 decimal places and two whole numbers: the whole numbers were right, the decimals not." },
  ],
  draw(r, level) {
    const name = r.int(0, NAMES.length - 1);
    if (level === 1) return { nums: drawDecimals(r, 1, 4), name };
    const w = r.int(0, 8), w2 = level === 3 ? w + 1 : w;
    const nums = [decimal(r, w, 3), decimal(r, w, 1), decimal(r, w2, r.int(1, 3)), decimal(r, level === 3 ? w2 : w, r.int(1, 3))];
    return { nums: r.shuffle(nums), name };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!distinctValues(v.nums)) out.push("The numbers have different values.");
    if (new Set(v.nums.map((n) => n.dp)).size < 2) out.push("The numbers have different numbers of decimal places.");
    const wholes = new Set(v.nums.map((n) => Math.floor(n.t / 1000))).size;
    if (level < 3 && wholes !== 1) out.push("Levels 1 and 2 share one whole number.");
    if (level === 3 && wholes !== 2) out.push("Level 3 has two whole numbers.");
    if (level === 1 && v.nums.some((n) => n.dp > 2)) out.push("Level 1 uses 1 and 2 decimal places.");
    if (level >= 2 && !v.nums.some((n) => n.dp === 3)) out.push("Levels 2 and 3 have a 3 dp number.");
    const pupil = pupilOrder(v.nums), right = sortedByValue(v.nums, "up");
    if (pupil.join() === right.join()) out.push("The pupil's order is wrong.");
    if (pupil.filter((s, i) => s !== right[i]).length < 2) out.push("At least two numbers are in the wrong place.");
    return out;
  },
  answer: (v) => listed(sortedByValue(v.nums, "up")),
  check: (v) => listed(sortedByColumns(v.nums, "up")),
  key: (v) => v.nums.map(show).sort().join(","),
  features: (v) => ({ places: Math.max(...v.nums.map((n) => n.dp)), name: NAMES[v.name] }),
  card(v, template) {
    const help = helpOf(template), name = NAMES[v.name];
    const pupil = pupilOrder(v.nums);
    const items: Item[] = [
      text(`${name} writes these numbers in order of size, smallest first.`),
      text(pupil.join(`,${NB}${NB}`)),
      text(`${name} is wrong. Write the numbers in the correct order.`),
    ];
    if (help !== "none") items.push(placeTable(pupil.map((s) => v.nums.find((n) => show(n) === s)!), help));
    items.push(...orderFrames(sortedByValue(v.nums, "up"), template));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* NP3.07: integers and decimals, negatives too                                                                 */
/* ------------------------------------------------------------------------------------------------------------ */

/** A random number for NP3.07: an integer, or a 1 or 2 dp decimal, between lo and hi thousandths. */
function mixedNumber(r: Random, lo: number, hi: number, integer: boolean): Num {
  if (integer) return mk(r.int(Math.floor(lo / 1000) + 1, Math.floor(hi / 1000)) * 1000);
  const dp = r.chance(0.6) ? 1 : 2, unit = 10 ** (3 - dp);
  const t = r.int(Math.ceil(lo / unit), Math.floor(hi / unit)) * unit;
  return mk(t);
}
const isInteger = (n: Num) => n.t % 1000 === 0;
const span = (nums: readonly Num[]) => Math.ceil(Math.max(...nums.map((n) => n.t)) / 1000) - Math.floor(Math.min(...nums.map((n) => n.t)) / 1000);
/** The number line's ends for a set of numbers: the whole numbers either side, at least 2 apart. */
function lineEnds(nums: readonly Num[]): [number, number] {
  const lo = Math.floor(Math.min(...nums.map((n) => n.t)) / 1000);
  const hi = Math.max(lo + 2, Math.ceil(Math.max(...nums.map((n) => n.t)) / 1000));
  return [lo * 1000, hi * 1000];
}
function drawMixed(r: Random, level: number, count: number): Num[] {
  const integers = r.int(1, 2);
  if (level === 1) {
    const lo = r.int(0, 4) * 1000;
    return r.shuffle(Array.from({ length: count }, (_, i) => mixedNumber(r, lo, lo + 3990, i < integers)));
  }
  if (level === 2) {
    const lo = -r.int(2, 6) * 1000;
    return r.shuffle(Array.from({ length: count }, (_, i) => mixedNumber(r, lo, Math.min(-10, lo + 3990), i < integers)));
  }
  const lo = -r.int(1, 3) * 1000;
  return r.shuffle(Array.from({ length: count }, (_, i) => mixedNumber(r, lo, lo + 3990, i < integers)));
}
/** The NP3.07 misconception for negatives: order by size ignoring the sign (−0.5 < −1.2). */
const ignoreSign = (a: Num, b: Num) => Math.abs(a.t) - Math.abs(b.t);
function mixedProblems(nums: readonly Num[], level: number): string[] {
  const out: string[] = [];
  if (!distinctValues(nums)) out.push("The numbers have different values.");
  if (nums.some((n) => n.t === 0)) out.push("No zero in the list.");
  if (!nums.some(isInteger)) out.push("The list has an integer.");
  if (nums.filter((n) => !isInteger(n)).length < 2) out.push("The list has at least two decimals.");
  if (span(nums) > 4) out.push("The numbers fit on a number line 4 units long.");
  const neg = nums.filter((n) => n.t < 0).length;
  if (level === 1) {
    if (neg) out.push("Level 1 numbers are positive.");
    if (!nums.some((a) => isInteger(a) && nums.some((b) => !isInteger(b) && Math.abs(a.t - b.t) < 1000))) out.push("Level 1 has a decimal within 1 of an integer (3 and 2.95).");
  }
  if (level === 2) {
    if (neg !== nums.length) out.push("Level 2 numbers are negative.");
    const decWholes = new Set(nums.filter((n) => !isInteger(n)).map((n) => Math.floor(Math.abs(n.t) / 1000)));
    if (decWholes.size < 2) out.push("Level 2 has negative decimals with different whole parts (−0.5 and −1.2).");
  }
  if (level === 3) {
    if (neg < 2 || neg === nums.length) out.push("Level 3 has at least two negatives and a positive.");
    if (!nums.some((n) => n.t < 0 && !isInteger(n))) out.push("Level 3 has a negative decimal.");
  }
  return out;
}
/** Order on the number line the card draws: the tool's own position for each number, left to right. */
function lineOrder(nums: readonly Num[], way: "up" | "down"): string[] {
  const [lo, hi] = lineEnds(nums);
  const doc = createLine({ axis: { minimum: plain(lo), maximum: plain(hi), step: "0.1", labelEvery: 10, variable: "" }, widthCm: 8.5 }).document;
  const at = nums.map((n) => ({ s: show(n), x: linePosition(doc, plain(n.t)) }));
  return at.sort((a, b) => (way === "up" ? a.x - b.x : b.x - a.x)).map((p) => p.s);
}
const mixedLine = (nums: readonly Num[], help: Help): Item => {
  const [lo, hi] = lineEnds(nums);
  return numberLine(lo, hi, help === "full" ? "0.1" : "1");
};

export const orderMixed: QuestionFamily<OrderDecValues> = {
  id: "np3.07-order-mixed",
  version: 1,
  objective: "NP3.07",
  title: "Order integers and decimals",
  starterForm: true,
  levels: [
    { level: 1, name: "Positive integers and decimals", adds: "Integers and decimals together: 2.95 is less than 3, 3.1 is more." },
    { level: 2, name: "Negative decimals", adds: "All negative: further from 0 is smaller, so −1.2 < −0.5." },
    { level: 3, name: "Both signs", adds: "Negative and positive integers and decimals in one list." },
  ],
  draw: (r, level) => ({ nums: drawMixed(r, level, 4), way: pickWay(r) }),
  problems(v, level) {
    const out = mixedProblems(v.nums, level);
    if (inOrder(v.nums)) out.push("The numbers are not already in order.");
    return out;
  },
  answer: (v) => listed(sortedByValue(v.nums, v.way)),
  // A second way: where each number sits on the card's number line, left to right.
  check: (v) => listed(lineOrder(v.nums, v.way)),
  key: (v) => `${v.nums.map(show).sort().join(",")}|${v.way}`,
  features: (v) => ({ way: v.way, negatives: v.nums.filter((n) => n.t < 0).length, integers: v.nums.filter(isInteger).length }),
  card(v, template) {
    const help = helpOf(template), items: Item[] = [];
    if (formOf(template) === "card") items.push(text(v.way === "up" ? SMALLEST_FIRST : LARGEST_FIRST));
    items.push(text(spread(v.nums)));
    if (help !== "none") items.push(mixedLine(v.nums, help));
    items.push(...orderFrames(sortedByValue(v.nums, v.way), template));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/** Largest: at least two positives; smallest: at least two negatives. */
const twoOfAnswerSign = (nums: readonly Num[], ask: "largest" | "smallest") =>
  nums.filter((n) => (ask === "largest" ? n.t > 0 : n.t < 0)).length >= 2;

export const largestSmallestMixed: QuestionFamily<ExtremeDecValues> = {
  id: "np3.07-largest-smallest",
  version: 1,
  objective: "NP3.07",
  title: "The largest or smallest of integers and decimals",
  levels: [
    { level: 1, name: "Positive integers and decimals", adds: "Five positive integers and decimals: 2.95 is less than 3." },
    { level: 2, name: "Negative decimals", adds: "Five negative numbers: the smallest is the one furthest from 0." },
    { level: 3, name: "Both signs", adds: "Negative and positive integers and decimals." },
  ],
  draw(r, level) {
    let nums = drawMixed(r, level, 5);
    const ask = r.pick(["largest", "smallest"] as const);
    // Level 3 (round 2 review): the answer is never the only number of its sign, so it needs a real comparison.
    for (let tries = 0; level === 3 && !twoOfAnswerSign(nums, ask) && tries < 200; tries++) nums = drawMixed(r, level, 5);
    return { nums, ask };
  },
  problems(v, level) {
    const out = mixedProblems(v.nums, level);
    if (level === 3 && !twoOfAnswerSign(v.nums, v.ask)) out.push(v.ask === "largest" ? "Level 3 largest has at least two positive numbers to compare." : "Level 3 smallest has at least two negative numbers to compare.");
    const right = extremeBy(v.nums, v.ask, (a, b) => a.t - b.t).t;
    // The trap each level is about gives a different answer: longer is larger, or ignoring the sign.
    const trap = level === 1 ? extremeBy(v.nums, v.ask, misOrder).t : extremeBy(v.nums, v.ask, ignoreSign).t;
    if (trap === right) out.push(level === 1 ? "Longer is larger gives a different answer." : "Ignoring the minus signs gives a different answer.");
    return out;
  },
  answer: (v) => show(extremeBy(v.nums, v.ask, (a, b) => a.t - b.t)),
  check: (v) => lineOrder(v.nums, v.ask === "largest" ? "down" : "up")[0],
  key: (v) => `${v.nums.map(show).sort().join(",")}|${v.ask}`,
  features: (v) => ({ ask: v.ask, negatives: v.nums.filter((n) => n.t < 0).length }),
  card(v, template) {
    const help = helpOf(template), items: Item[] = [];
    const ask = `Write down the ${v.ask} number.`;
    items.push(text(formOf(template) === "card" ? `Here are some numbers. ${ask}` : ask));
    items.push(text(spread(v.nums)));
    if (help !== "none") items.push(mixedLine(v.nums, help));
    items.push(answerLine(largestSmallestMixed.answer(v)));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.07-missing-number (missing piece)                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

export type MissingValues = { nums: Num[]; gap: number; kind: "integer" | "tenth" };
const BOX = "□";

/**
 * The level 3 line (round 1 review): all the numbers lie within a few tenths, so a line in ones or tenths cannot
 * tell them apart. Draw the tenths that hold the list, ticks every 0.01 and labels every 0.1, three tenths long; a
 * list inside two tenths is widened on the side of the outer number, so the missing tenth is never the middle label.
 */
function hundredthsEnds(v: MissingValues): [number, number] {
  const t = v.nums.map((n) => n.t);
  let lo = Math.floor(Math.min(...t) / 100) * 100, hi = Math.ceil(Math.max(...t) / 100) * 100;
  if (hi - lo < 300) {
    if (v.gap === 1) hi = lo + 300;
    else lo = hi - 300;
  }
  return [lo, hi];
}
const hundredthsLine = (v: MissingValues): Item => {
  const [lo, hi] = hundredthsEnds(v);
  return numberLine(lo, hi, "0.1", undefined, 10, "0.01");
};

export const missingNumber: QuestionFamily<MissingValues> = {
  id: "np3.07-missing-number",
  version: 1,
  objective: "NP3.07",
  title: "The missing number in an ordered list",
  levels: [
    { level: 1, name: "Integer missing, positive", adds: "Four positive numbers in order; the missing one is the only integer that fits." },
    { level: 2, name: "Integer missing, negative", adds: "Four negative numbers in order; the missing integer sits between two negative decimals." },
    { level: 3, name: "One decimal place missing", adds: "The missing number has one decimal place and sits between two 2 dp numbers, either sign." },
  ],
  draw(r, level) {
    const gap = r.int(1, 2), kind = level === 3 ? "tenth" : "integer";
    const unit = kind === "integer" ? 1000 : 100;
    const m = level === 1 ? r.int(1, 19) * 1000 : level === 2 ? -r.int(1, 9) * 1000 : r.int(-29, 29) * 100;
    // The neighbours: decimals inside the gaps either side of the missing number, finer than its own places.
    const near = (sign: number) => {
      const fine = kind === "integer" ? (r.chance(0.6) ? 100 : 10) : 10;
      return m + sign * r.int(1, unit / fine - 1) * fine;
    };
    const left = near(-1), right = near(1);
    const far = (from: number, sign: number) => from + sign * r.int(2, kind === "integer" ? 12 : 9) * (kind === "integer" ? 100 : 10);
    const nums = gap === 1 ? [left, m, right, far(right, 1)] : [far(left, -1), left, m, right];
    return { nums: nums.map((t) => mk(t)), gap, kind };
  },
  problems(v, level) {
    const out: string[] = [];
    const t = v.nums.map((n) => n.t), m = v.nums[v.gap];
    if (!t.every((x, i) => i === 0 || x > t[i - 1])) out.push("The list is in order, smallest first.");
    if (v.gap < 1 || v.gap > 2) out.push("The missing number is inside the list.");
    if (v.nums.some((n) => n.t === 0)) out.push("No zero in the list.");
    if (level === 1 && t.some((x) => x <= 0)) out.push("Level 1 numbers are positive.");
    if (level === 2 && t.some((x) => x >= 0)) out.push("Level 2 numbers are negative.");
    if (v.kind === "integer" && !isInteger(m)) out.push("The missing number is an integer.");
    if (v.kind === "tenth" && minDp(m.t) !== 1) out.push("The missing number has one decimal place.");
    if (v.kind === "tenth" && (minDp(v.nums[v.gap - 1].t) !== 2 || minDp(v.nums[v.gap + 1].t) !== 2)) out.push("Its neighbours have 2 decimal places.");
    if (v.kind === "integer" && v.nums.some((n, i) => i !== v.gap && isInteger(n))) out.push("Only the missing number is an integer.");
    if (v.kind === "tenth") {
      const [lo, hi] = hundredthsEnds(v);
      if (hi - lo !== 300) out.push("Level 3 numbers fit on a line three tenths long, in hundredths.");
    }
    return out;
  },
  answer: (v) => show(v.nums[v.gap]),
  // A second way: step along the number line from the left neighbour in integers (or tenths) and keep every
  // value of that kind before the right neighbour; there must be exactly one.
  check(v) {
    const step = v.kind === "integer" ? 1000 : 100, lo = v.nums[v.gap - 1].t, hi = v.nums[v.gap + 1].t;
    const found: number[] = [];
    for (let x = Math.ceil(lo / step) * step; x < hi; x += step) if (x > lo && (v.kind === "integer" || x % 1000 !== 0)) found.push(x);
    return found.length === 1 ? fmt(found[0]) : `${found.length} numbers fit`;
  },
  key: (v) => `${v.nums.map(show).join(",")}|${v.gap}`,
  features: (v) => ({ kind: v.kind, gap: v.gap, sign: v.nums[v.gap].t < 0 ? "negative" : "positive" }),
  card(v, template) {
    const help = helpOf(template);
    const shown = v.nums.map((n, i) => (i === v.gap ? BOX : show(n)));
    const items: Item[] = [
      text("These numbers are in order of size, smallest first."),
      text(shown.join(`,${NB}${NB}`)),
      text(`The missing number ${v.kind === "integer" ? "is an integer" : "has one decimal place"}. Write down the missing number.`),
    ];
    if (help !== "none") items.push(v.kind === "tenth" ? hundredthsLine(v) : mixedLine(v.nums, help));
    items.push(answerLine(show(v.nums[v.gap])));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* NP3.10 midpoints                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

export type MidpointValues = { a: number; b: number };
/** The midpoint by finding the mean: add, then halve (exact in thousandths: ends are whole tenths). */
const mean = (a: number, b: number) => (a + b) / 2;
/** The midpoint a second way: count on half the gap from the smaller number. */
const halfGap = (a: number, b: number) => Math.min(a, b) + Math.abs(b - a) / 2;

function midpointSteps(a: number, b: number, help: Help): Item[] {
  if (help === "full") return [answerLine(fmt(a + b), "", `${fmt(a)} + ${fmt(b)} =`)];
  if (help === "frame")
    return [{ type: "answerLine", prefix: "(", suffix: ") ÷ 2", answer: "", inline: false, blanks: [{ before: "", answer: fmt(a) }, { before: "+", answer: fmt(b) }] } as unknown as Item];
  return [working(15)];
}

export const midpoint: QuestionFamily<MidpointValues> = {
  id: "np3.10-midpoint",
  version: 1,
  objective: "NP3.10",
  title: "The midpoint of two numbers",
  levels: [
    { level: 1, name: "Even gap", adds: "Two whole numbers an even gap apart: the midpoint is a whole number." },
    { level: 2, name: "Odd gap", adds: "Two whole numbers an odd gap apart: the midpoint ends in .5." },
    { level: 3, name: "Decimals", adds: "Numbers with one decimal place: the midpoint may have two." },
  ],
  draw(r, level) {
    let a: number, b: number;
    if (level === 3) { a = r.int(0, 150) * 100; b = r.int(0, 150) * 100; }
    else { a = r.int(0, 60) * 1000; b = r.int(0, 100) * 1000; }
    return { a, b };
  },
  problems(v, level) {
    const out: string[] = [];
    const gap = Math.abs(v.b - v.a);
    if (v.a < 0 || v.b < 0) out.push("No negative numbers (adding negatives comes in NP7).");
    if (level < 3) {
      if (!isInteger(mk(v.a)) || !isInteger(mk(v.b))) out.push("Levels 1 and 2 use whole numbers.");
      if (gap < 4000) out.push("The numbers are at least 4 apart.");
      if (level === 1 && (gap / 1000) % 2 !== 0) out.push("Level 1 has an even gap.");
      if (level === 2 && (gap / 1000) % 2 !== 1) out.push("Level 2 has an odd gap.");
    } else {
      if (isInteger(mk(v.a)) && isInteger(mk(v.b))) out.push("Level 3 has a decimal.");
      if (gap < 500) out.push("The numbers are at least 0.5 apart.");
    }
    // The misconception (halving only the second number) must not land on the right answer.
    if (v.a + v.b / 2 === mean(v.a, v.b) || v.b / 2 === mean(v.a, v.b)) out.push("Halving only the second number gives a different answer.");
    return out;
  },
  answer: (v) => fmt(mean(v.a, v.b)),
  check: (v) => fmt(halfGap(v.a, v.b)),
  key: (v) => `${v.a}|${v.b}`,
  features: (v) => ({ larger: v.a > v.b ? "first" : "second", half: (v.a + v.b) % 1000 === 0 ? "whole" : "decimal" }),
  card(v, template) {
    const help = helpOf(template), items: Item[] = [];
    items.push(text(formOf(template) === "card" ? `Work out the number that is halfway between ${fmt(v.a)} and ${fmt(v.b)}.` : `${fmt(v.a)} and ${fmt(v.b)}`));
    items.push(...midpointSteps(v.a, v.b, help));
    items.push(answerLine(fmt(mean(v.a, v.b))));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* np3.10-midpoint-line */

export type MidLineValues = { min: number; step: number; intervals: number; labelEvery: number; a: number; b: number };
const LINE_SCALES: Record<number, { step: number; labelEvery: number; intervals: number }[]> = {
  1: [{ step: 1000, labelEvery: 5, intervals: 20 }],
  2: [{ step: 2000, labelEvery: 5, intervals: 20 }, { step: 5000, labelEvery: 4, intervals: 20 }, { step: 10000, labelEvery: 5, intervals: 20 }],
  3: [{ step: 100, labelEvery: 5, intervals: 20 }],
};
const lineDoc = (v: MidLineValues) =>
  createLine({
    axis: { minimum: plain(v.min), maximum: plain(v.min + v.step * v.intervals), step: plain(v.step), labelEvery: v.labelEvery, variable: "" },
    widthCm: 8.5,
    markers: [{ id: "a", value: plain(v.a), label: "A" }, { id: "b", value: plain(v.b), label: "B" }],
  }).document;

export const midpointLine: QuestionFamily<MidLineValues> = {
  id: "np3.10-midpoint-line",
  version: 1,
  objective: "NP3.10",
  title: "The midpoint of two points on a number line",
  levels: [
    { level: 1, name: "Ones", adds: "A number line in ones, labelled every 5: read A and B, then add and halve." },
    { level: 2, name: "Steps of 2, 5 or 10", adds: "Ticks go up in 2s, 5s or 10s: find what one interval is worth first." },
    { level: 3, name: "Tenths", adds: "Ticks go up in tenths: the midpoint may have two decimal places." },
  ],
  draw(r, level) {
    const s = r.pick(LINE_SCALES[level]);
    const unit = s.step * s.labelEvery;
    const min = level === 3 ? r.int(0, 8) * 1000 : level === 1 ? r.int(0, 6) * 5000 : r.int(0, 3) * unit;
    const i = r.int(0, s.intervals), j = r.int(0, s.intervals);
    return { min, step: s.step, intervals: s.intervals, labelEvery: s.labelEvery, a: min + Math.min(i, j) * s.step, b: min + Math.max(i, j) * s.step };
  },
  problems(v, level) {
    const out: string[] = [];
    const ticks = (v.b - v.a) / v.step;
    if (!LINE_SCALES[level].some((s) => s.step === v.step && s.labelEvery === v.labelEvery)) out.push(`Level ${level} uses its own scales.`);
    if (ticks < 3) out.push("A and B are at least 3 ticks apart.");
    const labelGap = v.step * v.labelEvery;
    if (v.a % labelGap === 0 && v.b % labelGap === 0) out.push("At least one of A and B is between the labels, so it is read from the scale.");
    if (v.a === v.min && v.b === v.min + v.step * v.intervals) out.push("A and B are not both at the ends.");
    return out;
  },
  answer: (v) => fmt(mean(v.a, v.b)),
  // A second way: halfway between the arrows on the drawn line, read back off the scale.
  check(v) {
    const d = lineDoc(v), m = lineMetrics(d);
    const x = (linePosition(d, plain(v.a)) + linePosition(d, plain(v.b))) / 2;
    const max = v.min + v.step * v.intervals;
    return fmt(Math.round(v.min + ((x - m.left) / (m.right - m.left)) * (max - v.min)));
  },
  key: (v) => `${v.min}|${v.step}|${v.a}|${v.b}`,
  features: (v) => ({ step: fmt(v.step), half: ((v.b - v.a) / v.step) % 2 === 0 ? "on a tick" : "between ticks" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [
      text(formOf(template) === "card" ? "Work out the number that is halfway between A and B." : "Halfway between A and B"),
      numberLine(v.min, v.min + v.step * v.intervals, "1", [{ id: "a", value: v.a, label: "A" }, { id: "b", value: v.b, label: "B" }], v.labelEvery, plain(v.step)),
    ];
    if (help !== "none")
      items.push({ type: "answerLine", prefix: "A =", suffix: "", answer: "", inline: false, blanks: [{ before: "", answer: fmt(v.a) }, { before: "B =", answer: fmt(v.b) }] } as unknown as Item);
    if (help === "full") items.push(answerLine(fmt(v.a + v.b), "", "A + B ="));
    if (help === "none") items.push(working(12));
    items.push(answerLine(fmt(mean(v.a, v.b))));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

/* np3.10-other-end (think backwards) */

export type OtherEndValues = { a: number; m: number };

export const otherEnd: QuestionFamily<OtherEndValues> = {
  id: "np3.10-other-end",
  version: 1,
  objective: "NP3.10",
  title: "One end and the midpoint given",
  levels: [
    { level: 1, name: "Other number larger", adds: "Whole numbers; the midpoint is above the end given, so count on the same gap again." },
    { level: 2, name: "Other number smaller", adds: "Whole numbers; the midpoint is below the end given, so count back the same gap." },
    { level: 3, name: "Decimals", adds: "Numbers with one decimal place, either way." },
  ],
  draw(r, level) {
    const unit = level === 3 ? 100 : 1000;
    const a = r.int(level === 3 ? 0 : 1, level === 3 ? 150 : 60) * unit, m = r.int(1, level === 3 ? 150 : 60) * unit;
    return { a, m };
  },
  problems(v, level) {
    const out: string[] = [];
    const other = 2 * v.m - v.a, gap = Math.abs(v.m - v.a);
    if (other < 0) out.push("The other number is not negative.");
    if (other === 0) out.push("The other number is not 0.");
    if (level === 1 && v.m <= v.a) out.push("Level 1: the midpoint is above the end given.");
    if (level === 2 && v.m >= v.a) out.push("Level 2: the midpoint is below the end given.");
    if (level < 3 && (v.a % 1000 || v.m % 1000)) out.push("Levels 1 and 2 use whole numbers.");
    if (level === 3 && v.a % 1000 === 0 && v.m % 1000 === 0) out.push("Level 3 has a decimal.");
    if (gap < (level === 3 ? 500 : 3000)) out.push(level === 3 ? "The midpoint is at least 0.5 from the end." : "The midpoint is at least 3 from the end.");
    if (level === 3 && v.m === v.a) out.push("The midpoint is not the end.");
    if (other > 100000) out.push("The other number is at most 100.");
    return out;
  },
  answer: (v) => fmt(2 * v.m - v.a),
  // A second way: the gap from the end to the midpoint, then the same gap again past the midpoint.
  check: (v) => fmt(v.m > v.a ? v.m + (v.m - v.a) : v.m - (v.a - v.m)),
  key: (v) => `${v.a}|${v.m}`,
  features: (v) => ({ way: v.m > v.a ? "up" : "down", decimal: v.a % 1000 || v.m % 1000 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template), gap = Math.abs(v.m - v.a);
    const items: Item[] = [text(`The number halfway between ${fmt(v.a)} and another number is ${fmt(v.m)}. Work out the other number.`)];
    const big = Math.max(v.a, v.m), small = Math.min(v.a, v.m);
    if (help === "full") items.push(answerLine(fmt(gap), "", `Gap: ${fmt(big)} − ${fmt(small)} =`));
    else if (help === "frame") items.push(answerLine(fmt(gap), "", "Gap ="));
    else items.push(working(15));
    items.push(answerLine(fmt(2 * v.m - v.a)));
    return { title: "", items } as Card;
  },
  checkTemplate,
};

export const NP3_DECIMALS: QuestionFamily<never>[] = [
  orderDecimals,
  largestSmallestDecimal,
  correctOrder,
  orderMixed,
  largestSmallestMixed,
  missingNumber,
  midpoint,
  midpointLine,
  otherEnd,
] as unknown as QuestionFamily<never>[];

