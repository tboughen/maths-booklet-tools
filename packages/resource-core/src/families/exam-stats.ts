/**
 * Exam-first statistics, probability, time and graph families (20 Dec 2026; ./exam-helpers.ts). The exam parts each
 * family copies are named on it. Charts are drawn by the Charts tool.
 * Probabilities are never simplified out of habit (booklet rule N15): the answer is the count over the total.
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import { GROUPED_DEFAULTS } from "../../../chart-core/src/shared";
import type { Features } from "../engine/family";
import { examFamily, gcd, line, num, text, NB, sum, signed, type Item, type Shown } from "./exam-helpers";

const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const cell = (t: string) => ({ text: t, state: "supplied" as const });
const tableItem = (columns: string[], rows: string[][]): Item => ({ type: "table", columns, rows: rows.map((r) => r.map(cell)) }) as unknown as Item;
const over = (n: number, d: number) => `{${n}/${d}}`;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp3.04-probability: SP3.04 Theoretical probabilities for equally likely outcomes (Year 8). Exam parts: JUN 2017 1F
 * Q12 (7 blue out of 17 pens), MOCK SET 02 3F Q1 (P(even) on a fair dice), MOCK SET 02 2F Q4 (find the number of boys
 * first), JUN 2018 1F Q7 (yellow or green).
 * Answer, two ways: the count over the total; and listing every outcome and counting the ones that fit.
 */
type ProbValues = { level: number; kind: number; counts: number[]; pick: number[]; ctx: number };
const DICE_EVENTS = ["an even number", "an odd number", "a number greater than 4", "a number less than 3", "a multiple of 3", "a 6", "a prime number", "a factor of 6"] as const;
const DICE_TEST: ((n: number) => boolean)[] = [(n) => n % 2 === 0, (n) => n % 2 === 1, (n) => n > 4, (n) => n < 3, (n) => n % 3 === 0, (n) => n === 6, (n) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d !== 0), (n) => 6 % n === 0];
const BAGS: readonly [string, string[]][] = [
  ["pens", ["blue", "black", "red"]],
  ["counters", ["red", "yellow", "green"]],
  ["sweets", ["orange", "lemon", "lime"]],
  ["marbles", ["white", "blue", "green"]],
];
export const probability = examFamily<ProbValues>({
  id: "sp3.04-probability",
  version: 1,
  objective: "SP3.04",
  title: "Probability of equally likely outcomes",
  starterForm: true,
  levels: [
    { level: 1, name: "A fair dice or spinner", adds: "The probability of an event on a fair dice or numbered spinner, such as P(even)." },
    { level: 2, name: "A bag of objects", adds: "The probability of one colour from a bag, such as 7 blue pens out of 17." },
    { level: 3, name: "Two colours or a missing count", adds: "Add two counts, or find a missing count from the total first." },
  ],
  draw(r, level) {
    if (level === 1) return { level, kind: r.int(0, DICE_EVENTS.length - 1), counts: [], pick: [], ctx: r.pick([6, 6, 4, 5, 8, 10, 12]) };
    const counts = [r.int(2, 12), r.int(2, 12), r.int(2, 12)];
    const ctx = r.int(0, BAGS.length - 1);
    if (level === 2) return { level, kind: 0, counts, pick: [r.int(0, 2)], ctx };
    const kind = r.int(0, 1);
    return { level, kind, counts, pick: kind === 0 ? r.shuffle([0, 1, 2]).slice(0, 2).sort() : [r.int(0, 2)], ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].slice(0, v.ctx).some(DICE_TEST[v.kind])) out.push("The event can happen.");
    if (level === 1 && v.kind === 7 && v.ctx !== 6) out.push("Factors of 6 only on a dice.");
    if (level > 1 && new Set(v.counts).size < 3) out.push("Three different counts.");
    if (level > 1 && sum(v.counts) > 30) out.push("At most 30 objects.");
    return out;
  },
  answer(v) {
    if (v.level === 1) {
      const sides = Array.from({ length: v.ctx }, (_, i) => i + 1);
      return over(sides.filter(DICE_TEST[v.kind]).length, v.ctx);
    }
    return over(sum(v.pick.map((i) => v.counts[i])), sum(v.counts));
  },
  check(v) {
    // List every outcome and count those that fit.
    const outcomes = v.level === 1 ? Array.from({ length: v.ctx }, (_, i) => v.ctx - i) : v.counts.flatMap((c, i) => Array.from({ length: c }, () => i));
    // Primes by counting factors (exactly two), not the trial division in DICE_TEST.
    const fitsOne = (o: number) => (v.kind === 6 ? outcomes.filter((d) => o % d === 0).length === 2 : DICE_TEST[v.kind](o));
    const fits = outcomes.filter((o) => (v.level === 1 ? fitsOne(o) : v.pick.includes(o))).length;
    return `{${fits}/${outcomes.length}}`;
  },
  key: (v) => `${v.level}|${v.kind}|${v.counts.join(",")}|${v.pick.join(",")}|${v.ctx}`,
  features: (v): Features => ({ kind: v.kind, context: v.level === 1 ? (v.ctx === 6 ? "dice" : "spinner") : BAGS[v.ctx][0] }),
  show(v): Shown {
    if (v.level === 1)
      return v.ctx === 6
        ? { ask: `A fair six-sided dice is rolled once. Write down the probability that it lands on ${DICE_EVENTS[v.kind]}.`, answer: line(probability.answer(v)) }
        : { ask: `A fair spinner has ${v.ctx} equal sections numbered 1 to ${v.ctx}. It is spun once. Write down the probability that it lands on ${DICE_EVENTS[v.kind]}.`, answer: line(probability.answer(v)) };
    const [things, colours] = BAGS[v.ctx];
    const list = `${v.counts[0]} ${colours[0]}, ${v.counts[1]} ${colours[1]} and ${v.counts[2]} ${colours[2]} ${things}`;
    if (v.level === 2) return { ask: `A bag contains ${list}. One of the ${things} is taken at random. Write down the probability that it is ${colours[v.pick[0]]}.`, answer: line(probability.answer(v)) };
    if (v.kind === 0) return { ask: `A bag contains ${list}. One of the ${things} is taken at random. Work out the probability that it is ${colours[v.pick[0]]} or ${colours[v.pick[1]]}.`, answer: line(probability.answer(v)) };
    const total = sum(v.counts), miss = v.pick[0], others = [0, 1, 2].filter((i) => i !== miss);
    return {
      ask: `A bag contains ${total} ${things}. ${v.counts[others[0]]} are ${colours[others[0]]} and ${v.counts[others[1]]} are ${colours[others[1]]}. The rest are ${colours[miss]}. One is taken at random. Work out the probability that it is ${colours[miss]}.`,
      full: [line(String(v.counts[miss]), "", `${colours[miss][0].toUpperCase()}${colours[miss].slice(1)}:`)],
      answer: line(probability.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp9.02-product-rule: SP9.02 Apply the product rule for counting (Year 10). Exam parts: JUN 2019 1H Q16 (three dials
 * 5 × 5 × 5; three different digits 5 × 4 × 3), JUN 2018 3H Q14 (16 teams play every other team twice: 16 × 15).
 * Answer, two ways: the product; and listing every arrangement and counting.
 */
type CountValues = { level: number; sizes: number[]; ctx: number };
// [where, first list, second list]
const MEALS: readonly [string, string, string][] = [["A café", "starters", "main courses"], ["A clothes shop", "shirts", "pairs of trousers"], ["A sandwich shop", "sandwiches", "drinks"], ["An ice cream van", "flavours of ice cream", "toppings"]];
export const productRule = examFamily<CountValues>({
  id: "sp9.02-product-rule",
  version: 1,
  objective: "SP9.02",
  title: "The product rule for counting",
  starterForm: true,
  levels: [
    { level: 1, name: "Two choices", adds: "Choose one from each of two lists, such as 3 starters and 5 main courses." },
    { level: 2, name: "Repeats allowed", adds: "Codes or dials where any digit can repeat, such as 5 × 5 × 5." },
    { level: 3, name: "No repeats", adds: "Numbers made from different digits, such as 5 × 4 × 3." },
    { level: 4, name: "Every team plays every other", adds: "Teams that play each other twice, n × (n − 1), or once, half of that." },
  ],
  draw(r, level) {
    if (level === 1) return { level, sizes: [r.int(2, 9), r.int(2, 9)], ctx: r.int(0, MEALS.length - 1) };
    if (level === 2) return { level, sizes: [r.int(3, 9), r.int(2, 4)], ctx: r.int(0, 1) };
    if (level === 3) return { level, sizes: [r.int(4, 9), r.int(2, 4)], ctx: 0 };
    return { level, sizes: [r.int(4, 20)], ctx: r.int(0, 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.sizes[0] === v.sizes[1]) out.push("Two different list sizes.");
    if (level === 2 && v.sizes[0] ** v.sizes[1] > 10_000) out.push("At most 10 000 codes.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return num(v.sizes[0] * v.sizes[1]);
    if (v.level === 2) return num(v.sizes[0] ** v.sizes[1]);
    if (v.level === 3) { let p = 1; for (let i = 0; i < v.sizes[1]; i++) p *= v.sizes[0] - i; return num(p); }
    return num((v.sizes[0] * (v.sizes[0] - 1)) / (v.ctx === 1 ? 2 : 1));
  },
  check(v) {
    // List every arrangement.
    let count = 0;
    if (v.level === 1) { for (let a = 0; a < v.sizes[0]; a++) for (let b = 0; b < v.sizes[1]; b++) count++; return num(count); }
    if (v.level === 4) { for (let a = 0; a < v.sizes[0]; a++) for (let b = v.ctx === 1 ? a + 1 : 0; b < v.sizes[0]; b++) if (a !== b) count++; return num(count); }
    const [n, k] = v.sizes;
    const walk = (used: number[]) => {
      if (used.length === k) { count++; return; }
      for (let d = 0; d < n; d++) if (v.level === 2 || !used.includes(d)) walk([...used, d]);
    };
    walk([]);
    return num(count);
  },
  key: (v) => `${v.level}|${v.sizes.join(",")}|${v.ctx}`,
  features: (v): Features => ({ n: v.sizes[0] }),
  show(v): Shown {
    if (v.level === 1) {
      const [where, a, b] = MEALS[v.ctx];
      return { ask: `${where} has ${v.sizes[0]} ${a} and ${v.sizes[1]} ${b}. Work out the number of different ways to choose one of the ${a} and one of the ${b}.`, answer: line(productRule.answer(v)) };
    }
    if (v.level === 2) {
      const [n, k] = v.sizes;
      const digits = Array.from({ length: n }, (_, i) => i + 1).join(", ");
      return v.ctx === 0
        ? { ask: `A lock has ${k} dials. Each dial can be set to any of the numbers ${digits}. Work out the number of different ways the dials can be set.`, answer: line(productRule.answer(v)) }
        : { ask: `A code is made of ${k} digits. Each digit is one of ${digits}. Digits can be used more than once. How many different codes are possible?`, answer: line(productRule.answer(v)) };
    }
    if (v.level === 3) {
      const [n, k] = v.sizes;
      return { ask: `Here are ${n} digit cards: ${Array.from({ length: n }, (_, i) => i + 1).join(", ")}. A ${["", "", "two", "three", "four"][k]}-digit number is made using ${k} different cards. How many different numbers can be made?`, answer: line(productRule.answer(v)) };
    }
    return { ask: `There are ${v.sizes[0]} teams in a league. Each team plays every other team ${v.ctx === 1 ? "once" : "twice"}. Work out the total number of matches played.`, answer: line(productRule.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm1.02-clock-times: GM1.02 Use 12- and 24-hour clocks (Year 7). Exam parts: JUN 2018 3F Q9 and JUN 2019 2F Q12
 * (minutes between two 24-hour times on a timetable), JUN 2019 1F Q9 (add a time to 10 30 am). Digital times only:
 * no analogue clock face is drawn (there is no clock tool yet).
 * Answer, two ways: minutes after midnight; and counting on in hours and minutes.
 */
type ClockValues = { level: number; start: number; mins: number; to24: boolean };
const t24 = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const t12 = (m: number) => {
  const h = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${mm}${NB}${h < 12 ? "am" : "pm"}`;
};
const hm = (m: number) => (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} hour${m >= 120 ? "s" : ""}${m % 60 ? ` ${m % 60} minutes` : ""}`);
export const clockTimes = examFamily<ClockValues>({
  id: "gm1.02-clock-times",
  version: 1,
  objective: "GM1.02",
  title: "12- and 24-hour clock times",
  starterForm: true,
  levels: [
    { level: 1, name: "Change the clock", adds: "Write a 12-hour time as a 24-hour time, or a 24-hour time as a 12-hour time." },
    { level: 2, name: "Time between", adds: "The number of minutes between two 24-hour times, across an hour." },
    { level: 3, name: "Add a time", adds: "Add hours and minutes to a 12-hour time, across noon or an hour." },
  ],
  draw(r, level) {
    const start = r.int(6, 21) * 60 + r.int(0, 11) * 5;
    if (level === 1) return { level, start: r.int(0, 23) * 60 + r.int(1, 59), mins: 0, to24: r.chance(0.5) };
    if (level === 2) return { level, start, mins: r.int(4, 22) * 5 + r.int(0, 4), to24: true };
    return { level, start, mins: r.int(1, 3) * 60 + r.int(1, 11) * 5, to24: false };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level > 1 && v.start + v.mins >= 24 * 60) out.push("The times stay within one day.");
    if (level > 1 && Math.floor(v.start / 60) === Math.floor((v.start + v.mins) / 60)) out.push("The times cross an hour.");
    if (level === 1 && (v.start < 60 || v.start % 60 === 0)) out.push("Level 1 times are after 1 am and not on the hour.");
    if (level === 3 && v.mins % 60 === 0) out.push("Level 3 adds hours and minutes.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return v.to24 ? t24(v.start) : t12(v.start);
    if (v.level === 2) return `${v.mins}`;
    return t12(v.start + v.mins);
  },
  check(v) {
    if (v.level === 1) {
      const h = Math.floor(v.start / 60), m = String(v.start % 60).padStart(2, "0");
      if (v.to24) return `${String(h).padStart(2, "0")}:${m}`;
      const hh = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${hh}:${m}${NB}${h >= 12 ? "pm" : "am"}`;
    }
    // Count on: to the next hour, whole hours, then the minutes left.
    const end = v.start + v.mins;
    if (v.level === 2) {
      const toHour = 60 - (v.start % 60);
      const hours = Math.floor(end / 60) - Math.ceil(v.start / 60);
      return String(toHour + hours * 60 + (end % 60));
    }
    let h = Math.floor(v.start / 60) + Math.floor(v.mins / 60), m = (v.start % 60) + (v.mins % 60);
    if (m >= 60) { h++; m -= 60; }
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `${hh}:${String(m).padStart(2, "0")}${NB}${h < 12 ? "am" : "pm"}`;
  },
  key: (v) => `${v.level}|${v.start}|${v.mins}|${v.to24}`,
  features: (v): Features => ({ noon: v.level === 3 && v.start < 720 && v.start + v.mins >= 720 ? "crosses" : "no" }),
  show(v): Shown {
    if (v.level === 1)
      return v.to24
        ? { ask: `Write ${t12(v.start)} as a 24-hour clock time.`, answer: line(t24(v.start)) }
        : { ask: `Write ${t24(v.start)} as a 12-hour clock time.`, answer: line(t12(v.start)) };
    if (v.level === 2) {
      return { ask: `A train leaves at ${t24(v.start)} and arrives at ${t24(v.start + v.mins)}. Work out how many minutes the journey takes.`, full: [line(String(60 - (v.start % 60)), "minutes", `${t24(v.start)} to ${t24(Math.ceil(v.start / 60) * 60)}:`)], answer: line(`${v.mins}`, "minutes") };
    }
    return { ask: `A film starts at ${t12(v.start)}. It lasts ${hm(v.mins)}. At what time does the film end?`, answer: line(t12(v.start + v.mins)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp7.07-dependent-trees: SP7.07 Use a tree diagram for dependent combined events (Year 9). Exam parts: JUN 2017 1H Q17
 * (two counters without replacement, no tree given), MOCK SET 02 3H Q16 (pick out the qualifying pairs), JUN 2018 2H
 * Q15 (exactly one: two routes added).
 * Answer, two ways: multiplying along branches and adding routes; and listing every ordered pair and counting.
 */
type TreeValues = { level: number; counts: number[]; ask: number; ctx: number };
const TREE_ASK = ["both {t} are {0}", "both {t} are the same colour", "the two {t} are different colours", "at least one of the {t} is {0}"] as const;
export const dependentTree = examFamily<TreeValues>({
  id: "sp7.07-dependent-trees",
  version: 1,
  objective: "SP7.07",
  title: "Probability without replacement",
  levels: [
    { level: 1, name: "One route", adds: "Two taken without replacement: both the same given colour (one route)." },
    { level: 2, name: "Two routes", adds: "Both the same colour, or one of each: add two routes." },
    { level: 3, name: "Three colours", adds: "Three colours in the bag: the same colour (three routes) or at least one of a colour." },
  ],
  draw(r, level) {
    const n = level === 3 ? 3 : 2;
    const counts = Array.from({ length: n }, () => r.int(2, 9));
    const ask = level === 1 ? 0 : level === 2 ? r.int(1, 2) : r.pick([1, 3]);
    return { level, counts, ask, ctx: r.int(0, BAGS.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (new Set(v.counts).size < v.counts.length) out.push("Different counts.");
    if (sum(v.counts) > (level === 3 ? 20 : 15)) out.push("A small bag.");
    return out;
  },
  answer(v) {
    const N = sum(v.counts), d = N * (N - 1);
    const same = (i: number) => v.counts[i] * (v.counts[i] - 1);
    let n = 0;
    if (v.ask === 0) n = same(0);
    else if (v.ask === 1) n = v.counts.reduce((s, _, i) => s + same(i), 0);
    else if (v.ask === 2) n = 2 * v.counts[0] * v.counts[1];
    else n = d - (N - v.counts[0]) * (N - v.counts[0] - 1);
    return over(n, d);
  },
  check(v) {
    const balls = v.counts.flatMap((c, i) => Array.from({ length: c }, () => i));
    let n = 0, d = 0;
    for (let a = 0; a < balls.length; a++)
      for (let b = 0; b < balls.length; b++) {
        if (a === b) continue;
        d++;
        const [x, y] = [balls[a], balls[b]];
        if ((v.ask === 0 && x === 0 && y === 0) || (v.ask === 1 && x === y) || (v.ask === 2 && x !== y) || (v.ask === 3 && (x === 0 || y === 0))) n++;
      }
    return `{${n}/${d}}`;
  },
  key: (v) => `${v.level}|${v.counts.join(",")}|${v.ask}|${v.ctx}`,
  features: (v): Features => ({ ask: v.ask }),
  show(v): Shown {
    const [things, colours] = BAGS[v.ctx];
    const parts = v.counts.map((c, i) => `${c} ${colours[i]}`);
    const list = parts.length === 2 ? `${parts[0]} and ${parts[1]}` : `${parts[0]}, ${parts[1]} and ${parts[2]}`;
    // Sweets come in flavours, not colours (reviewer 20 Dec).
    const q = TREE_ASK[v.ask].replace("{0}", colours[0]).replace("{t}", things).replace(/colours?/, (w) => (things === "sweets" ? w.replace("colour", "flavour") : w));
    return {
      ask: `A bag contains ${list} ${things}. Two ${things} are taken at random without replacement. Work out the probability that ${q}.`,
      // Help gives the first pick only; the reduced second branch is the skill (reviewer 20 Dec).
      full: [text(`First ${things.slice(0, -1)}: P(${colours[0]}) = ${over(v.counts[0], sum(v.counts))}`)],
      answer: line(dependentTree.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp2.01-pictogram: SP2.01 Construct and interpret a pictogram (Year 7). Exam parts: JUN 2019 2F Q9 (read two values
 * with a quarter symbol), MOCK SET 05 2F Q7 (a key of 16: whole, half and three-quarter symbols; total three days).
 * Drawn by the Charts tool.
 * Answer, two ways: the values the chart was drawn from; and the symbols read back (whole symbols and a part) times the key.
 */
type PictoValues = { level: number; key: number; quarters: number[]; ask: number[]; ctx: number };
// [what was counted, unit, rows, verb, "on" a day or "in" a month]
const PICTO: readonly [string, string, string[], string, string][] = [
  ["cars sold", "cars", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "sold", "on"],
  ["books borrowed", "books", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "borrowed", "on"],
  ["ice creams sold", "ice creams", ["June", "July", "August", "September"], "sold", "in"],
  ["cups of tea sold", "cups of tea", ["Saturday", "Sunday", "Monday", "Tuesday"], "sold", "on"],
];
function pictogram(v: PictoValues): ChartEnvelope {
  const [, unit, cats] = PICTO[v.ctx];
  const values = v.quarters.map((q) => String((q * v.key) / 4));
  const e = createChart();
  const max = Math.max(...v.quarters) * v.key / 4;
  e.document = {
    ...e.document,
    kind: "pictogram",
    categories: cats.slice(0, v.quarters.length),
    series: [{ name: unit, fill: "white", values: values.map((value) => ({ value, show: "show" as const })) }],
    axis: { min: "0", max: String(Math.ceil(max / 10) * 10 || 10), step: String(Math.max(1, Math.ceil(max / 50) * 5)), minor: 1 },
    yTitle: "",
    xTitle: "",
    grid: "major",
    key: false,
    heightMm: 60,
    barMm: 7,
    pictogram: { symbol: "circle", symbolMm: 8, key: { value: String(v.key), show: "show" }, unit },
  } as ChartEnvelope["document"];
  return validateChart(e);
}
export const pictogramRead = examFamily<PictoValues>({
  id: "sp2.01-pictogram",
  version: 1,
  objective: "SP2.01",
  title: "Read a pictogram",
  columns: 1,
  levels: [
    { level: 1, name: "Whole and half symbols", adds: "Read one row: whole symbols and maybe a half." },
    { level: 2, name: "Quarter symbols", adds: "Read one row with a quarter or three-quarter symbol." },
    { level: 3, name: "A total or a difference", adds: "Add two rows, or find how many more in one row than another." },
  ],
  draw(r, level) {
    const ctx = r.int(0, PICTO.length - 1);
    const n = PICTO[ctx][2].length;
    const key = level === 1 ? r.pick([2, 4, 6, 10, 20]) : r.pick([4, 8, 12, 16, 20]);
    const quarters = Array.from({ length: n }, () => (level === 1 ? r.int(1, 10) * 2 : r.int(2, 20)));
    const ask = level === 3 ? r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, 2) : [r.int(0, n - 1)];
    return { level, key, quarters, ask, ctx: level === 3 ? ctx + (r.chance(0.5) ? 100 : 0) : ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const ctx = v.ctx % 100;
    if (v.quarters.length !== PICTO[ctx][2].length) out.push("One value a row.");
    if (v.quarters.some((q) => q < 1 || q > 20)) out.push("Up to five symbols a row.");
    if (v.quarters.some((q) => (q * v.key) % 4)) out.push("Every row is a whole number.");
    if (level === 1 && v.quarters.some((q) => q % 2)) out.push("Level 1 has whole and half symbols only.");
    if (level === 2 && v.quarters[v.ask[0]] % 2 === 0) out.push("The level 2 row ends in a quarter or three quarters.");
    if (new Set(v.quarters).size < 3) out.push("The rows vary.");
    if (level === 3 && v.ctx >= 100 && v.quarters[v.ask[0]] === v.quarters[v.ask[1]]) out.push("A difference is not zero.");
    return out;
  },
  answer(v) {
    const val = (i: number) => (v.quarters[i] * v.key) / 4;
    if (v.level < 3) return num(val(v.ask[0]));
    return num(v.ctx >= 100 ? Math.abs(val(v.ask[0]) - val(v.ask[1])) : val(v.ask[0]) + val(v.ask[1]));
  },
  check(v) {
    // Read each row back as whole symbols and a part of a symbol.
    const read = (i: number) => { const q = v.quarters[i]; return Math.floor(q / 4) * v.key + ((q % 4) * v.key) / 4; };
    if (v.level < 3) return num(read(v.ask[0]));
    const [a, b] = [read(v.ask[0]), read(v.ask[1])];
    return num(v.ctx >= 100 ? (a > b ? a - b : b - a) : a + b);
  },
  key: (v) => `${v.level}|${v.key}|${v.quarters.join(",")}|${v.ask.join(",")}|${v.ctx}`,
  features: (v): Features => ({ key: v.key, ask: v.level === 3 ? (v.ctx >= 100 ? "difference" : "total") : "one row" }),
  show(v): Shown {
    const ctx = v.ctx % 100;
    const [what, unit, cats, verb, on] = PICTO[ctx];
    const before = [text(`The pictogram shows the number of ${what}.`), chartItem(pictogram({ ...v, ctx }))];
    if (v.level < 3) return { before, ask: `How many ${unit} were ${verb} ${on} ${cats[v.ask[0]]}?`, answer: line(pictogramRead.answer(v)) };
    const [a, b] = v.ask.map((i) => cats[i]);
    return v.ctx >= 100
      ? { before, ask: `How many more ${unit} were ${verb} ${on} ${v.quarters[v.ask[0]] > v.quarters[v.ask[1]] ? a : b} than ${on} ${v.quarters[v.ask[0]] > v.quarters[v.ask[1]] ? b : a}?`, answer: line(pictogramRead.answer(v)) }
      : { before, ask: `Work out the total number of ${unit} ${verb} ${on} ${a} and ${b}.`, answer: line(pictogramRead.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp8.07-pie-chart-angles: SP8.07 Construct and interpret pie charts (Year 10). Exam parts: JUN 2018 2F Q12 and MOCK
 * SET 03 3F Q8 (work out the angles: 36 fans, 45 people), MOCK SET 01 2F Q21 (an angle as a number of students).
 * Answer, two ways: the share of 360°; and the degrees for one person counted up.
 */
type PieValues = { level: number; total: number; counts: number[]; ask: number; ctx: number };
// [what it shows, who, groups, one of them, what each group did (when not "chose ...")]
const PIE: readonly [string, string, string[], string, string[]?][] = [
  ["the favourite snack of some football fans", "fans", ["burger", "pie", "hot dog", "chips"], "fan"],
  ["how some students travel to school", "students", ["walk", "bus", "car", "cycle"], "student", ["walk to school", "travel by bus", "travel by car", "cycle to school"]],
  ["the favourite sport of some pupils", "pupils", ["football", "tennis", "rugby", "swimming"], "pupil"],
  ["the favourite colour of some people", "people", ["red", "blue", "green", "yellow"], "person"],
];
const PIE_TOTALS = [12, 18, 20, 24, 30, 36, 40, 45, 60, 72, 90, 120, 180] as const;
export const pieAngles = examFamily<PieValues>({
  id: "sp8.07-pie-chart-angles",
  version: 1,
  objective: "SP8.07",
  title: "Pie chart angles",
  starterForm: true,
  levels: [
    { level: 1, name: "Find an angle", adds: "Work out the angle for one group from a frequency table." },
    { level: 2, name: "Find a frequency", adds: "Work out the number in a group from its angle and the total." },
    { level: 3, name: "Find the total", adds: "Work out the total from one group's number and angle." },
  ],
  draw(r, level) {
    const total = r.pick(PIE_TOTALS);
    const counts = [r.int(1, total - 3), 0, 0];
    counts[1] = r.int(1, total - counts[0] - 2);
    counts[2] = total - counts[0] - counts[1];
    return { level, total, counts: r.shuffle(counts), ask: r.int(0, 2), ctx: r.int(0, PIE.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (sum(v.counts) !== v.total || v.counts.some((c) => c < 1)) out.push("Every group has someone in it and the groups make the total.");
    if (v.counts.some((c) => (c * 360) % v.total)) out.push("Every angle is a whole number of degrees.");
    if (new Set(v.counts).size < 3) out.push("Three different groups.");
    if (v.counts.some((c) => (c * 360) / v.total < 20)) out.push("Every sector is at least 20°.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${(v.counts[v.ask] * 360) / v.total}°`;
    if (v.level === 2) return num(v.counts[v.ask]);
    return num(v.total);
  },
  check(v) {
    // Degrees for one person, then count up.
    const per = 360 / v.total;
    let angle = 0;
    for (let i = 0; i < v.counts[v.ask]; i++) angle += per;
    if (v.level === 1) return `${Math.round(angle)}°`;
    if (v.level === 2) { let n = 0; for (let a = 0; a < Math.round(angle) - 1e-9; a += per) n++; return num(n); }
    let n = 0;
    for (let a = 0; a < 360 - 1e-9; a += Math.round(angle) / v.counts[v.ask]) n++;
    return num(n);
  },
  key: (v) => `${v.level}|${v.total}|${v.counts.join(",")}|${v.ask}|${v.ctx}`,
  features: (v): Features => ({ total: v.total }),
  show(v): Shown {
    const [about, who, cats, one, did] = PIE[v.ctx];
    const chose = did ? did[v.ask] : `chose ${cats[v.ask]}`;
    const angle = (v.counts[v.ask] * 360) / v.total;
    if (v.level === 1)
      return {
        before: [text(`The table shows ${about}.`), tableItem(["", ...cats.slice(0, 3)], [["Frequency", ...v.counts.map(String)]])],
        ask: `A pie chart is drawn for this information. Work out the angle of the sector for ${cats[v.ask]}.`,
        full: [line(`${360 / v.total}°`, "", `One ${one}:`)],
        answer: line(pieAngles.answer(v)),
      };
    if (v.level === 2) return { ask: `A pie chart shows ${about}. There are ${v.total} ${who}. The angle for ${cats[v.ask]} is ${angle}°. Work out how many ${who} ${chose}.`, answer: line(num(v.counts[v.ask]), who) };
    return { ask: `A pie chart shows ${about}. ${v.counts[v.ask]} ${who} ${chose}. The angle for ${cats[v.ask]} is ${angle}°. Work out the total number of ${who}.`, answer: line(num(v.total), who) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.05-box-plot: SP10.05 Construct and interpret a box plot (Year 11). Exam parts: JUN 2017 3H Q9 (read the
 * quartiles and work out the interquartile range), MOCK SET 01 3H Q11 (the median and quartiles of 15 ordered values).
 * Drawn by the Charts tool.
 * Answer, two ways: the five values the plot or list was made from; and the list's positions counted ((n + 1)/4).
 */
type BoxValues = { level: number; five: number[]; step: number; data: number[]; ask: number; ctx: number };
// [axis title, what it shows, believable lowest and highest values, tick halves] (reviewer 20 Dec: real apple masses)
const BOX: readonly [string, string, number, number, number[]][] = [
  ["Time (minutes)", "times, in minutes, some people took to run a race", 20, 90, [1, 2, 5]],
  ["Mass (grams)", "masses, in grams, of some apples", 80, 250, [5, 10]],
  ["Height (cm)", "heights, in cm, of some plants", 5, 80, [1, 2, 5]],
  ["Money spent (£)", "amounts some people spent, in pounds", 2, 100, [1, 2, 5, 10]],
];
function boxEnvelope(v: BoxValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "boxplot";
  const show = "show" as const;
  const [min, lq, median, uq, max] = v.five.map((x) => ({ value: String(x), show }));
  const lo = Math.floor(v.five[0] / (v.step * 2)) * v.step * 2, hi = Math.ceil(v.five[4] / (v.step * 2)) * v.step * 2;
  e.document.boxplot = { rows: [{ label: "", min, lq, median, uq, max }], axis: { min: String(lo), max: String(hi), step: String(v.step * 2), stepMm: 16, title: BOX[v.ctx][0] }, bandMm: 24, line: "none" };
  return validateChart(e);
}
const BOX_ASK = ["the median", "the range", "the interquartile range"] as const;
export const boxPlot = examFamily<BoxValues>({
  id: "sp10.05-box-plot",
  version: 1,
  objective: "SP10.05",
  title: "Box plots",
  columns: 1,
  levels: [
    { level: 1, name: "Read a box plot", adds: "Read the median, the range or the interquartile range from a box plot." },
    { level: 2, name: "Quartiles from a list", adds: "Find the interquartile range of 11 or 15 ordered values." },
  ],
  draw(r, level) {
    const ctx = r.int(0, BOX.length - 1);
    if (level === 1) {
      const [, , lo, hi, steps] = BOX[ctx];
      const step = r.pick(steps);
      const base = r.int(Math.ceil(lo / (step * 2)), Math.floor(hi / (step * 2))) * step * 2;
      const gaps = Array.from({ length: 4 }, () => r.int(1, 5) * step);
      const five = gaps.reduce((acc, g) => [...acc, acc[acc.length - 1] + g], [base]);
      return { level, five, step, data: [], ask: r.int(0, 2), ctx };
    }
    const n = r.pick([11, 15]);
    const [, , lo, hi] = BOX[ctx];
    const from = r.int(lo, Math.max(lo, hi - 50));
    const data = Array.from({ length: n }, () => r.int(from, from + 50)).sort((a, b) => a - b);
    return { level, five: [], step: 1, data, ask: 2, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1) {
      const w = v.five[4] - v.five[0], lo = Math.floor(v.five[0] / (v.step * 2)) * v.step * 2, hi = Math.ceil(v.five[4] / (v.step * 2)) * v.step * 2;
      if (((hi - lo) / (v.step * 2)) * 16 > 160) out.push("The axis fits the card.");
      if (w < v.step * 6) out.push("The plot is wide enough to read.");
      if (v.five.some((x) => x % v.step)) out.push("Every value is on a tick.");
      if (v.five[0] < BOX[v.ctx][2] || v.five[4] > BOX[v.ctx][3]) out.push("Believable values for the context.");
    } else {
      if (new Set(v.data).size < v.data.length - 2) out.push("Mostly different values.");
      const q = (k: number) => v.data[k - 1];
      const n = v.data.length;
      if (q((3 * (n + 1)) / 4) === q((n + 1) / 4)) out.push("The interquartile range is not zero.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 2) { const n = v.data.length; return num(v.data[(3 * (n + 1)) / 4 - 1] - v.data[(n + 1) / 4 - 1]); }
    const [mn, lq, md, uq, mx] = v.five;
    return num(v.ask === 0 ? md : v.ask === 1 ? mx - mn : uq - lq);
  },
  check(v) {
    if (v.level === 2) {
      // Halves: the lower half's middle and the upper half's middle (n odd, median left out).
      const n = v.data.length, half = (n - 1) / 2;
      const low = v.data.slice(0, half), up = v.data.slice(half + 1);
      return num(up[(up.length - 1) / 2] - low[(low.length - 1) / 2]);
    }
    const e = boxEnvelope(v), row = e.document.boxplot!.rows[0];
    const g = (k: "min" | "lq" | "median" | "uq" | "max") => Number(row[k].value);
    return num(v.ask === 0 ? g("median") : v.ask === 1 ? g("max") - g("min") : g("uq") - g("lq"));
  },
  key: (v) => `${v.level}|${v.five.join(",")}|${v.step}|${v.data.join(",")}|${v.ask}|${v.ctx}`,
  features: (v): Features => ({ ask: BOX_ASK[v.ask], n: v.data.length || 5 }),
  show(v): Shown {
    if (v.level === 1) return { before: [text(`The box plot shows information about the ${BOX[v.ctx][1]}.`), chartItem(boxEnvelope(v))], ask: `Work out ${BOX_ASK[v.ask]}.`, answer: line(boxPlot.answer(v)) };
    return { before: [text(`Here are the ${BOX[v.ctx][1]}, in order.`), text(v.data.join(`, `))], ask: "Work out the interquartile range.", full: [line(num(v.data[(v.data.length + 1) / 4 - 1]), "", "Lower quartile:"), line(num(v.data[(3 * (v.data.length + 1)) / 4 - 1]), "", "Upper quartile:")], answer: line(boxPlot.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp11.05-histogram: SP11.05 Solve problems involving histograms (Year 11). Exam parts: JUN 2017 2H Q13 (frequency
 * density × width, half of a bar), JUN 2019 3H Q21 (the number in a range), JUN 2018 2H Q17. Drawn by the Charts tool.
 * Answer, two ways: frequencies added from the classes; and areas of the bars (density × width) read back.
 */
type HistValues = { level: number; edges: number[]; freq: number[]; ask: number; ctx: number };
// [axis title, variable, what it shows, what is counted] (values that fit 0 to 120 and are believable from 0)
const HIST: readonly [string, string, string, string][] = [["Time (t minutes)", "t", "times some people took to finish a puzzle", "people"], ["Age (a years)", "a", "ages of some people at a cinema", "people"], ["Height (h cm)", "h", "heights of some plants", "plants"]];
function histEnvelope(v: HistValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "histogram";
  const fd = v.freq.map((f, i) => f / (v.edges[i + 1] - v.edges[i]));
  const top = Math.max(...fd);
  const step = top <= 2 ? 0.2 : top <= 5 ? 0.5 : 1;
  const ySteps = Math.ceil(top / step) + 1;
  const xmax = v.edges[v.edges.length - 1];
  const xstep = xmax <= 60 ? 10 : 20;
  e.document.grouped = {
    ...structuredClone(GROUPED_DEFAULTS),
    variable: HIST[v.ctx][1],
    xAxis: { min: "0", max: String(Math.ceil(xmax / xstep) * xstep), step: String(xstep), stepMm: 16, title: HIST[v.ctx][0] },
    table: "none",
    histogram: { yAxis: { min: "0", max: String(Math.round((Math.ceil(top / step) * step + step) * 10) / 10), step: String(step), stepMm: ySteps > 8 ? 8 : 10, title: "Frequency density" }, fill: "grey" },
    classes: v.freq.map((f, i) => ({ lower: String(v.edges[i]), upper: String(v.edges[i + 1]), frequency: String(f), table: "show" as const, graph: "show" as const, frequency2: "", graph2: "show" as const })),
  };
  return validateChart(e);
}
export const histogram = examFamily<HistValues>({
  id: "sp11.05-histogram",
  version: 1,
  objective: "SP11.05",
  title: "Frequencies from a histogram",
  columns: 1,
  levels: [
    { level: 1, name: "One class", adds: "The frequency of one class: frequency density × class width." },
    { level: 2, name: "The total", adds: "The total frequency: add every bar's area." },
    { level: 3, name: "Part of a class", adds: "An estimate for a range that cuts a class in half." },
  ],
  draw(r, level) {
    const widths = Array.from({ length: r.int(4, 5) }, () => r.pick([5, 10, 10, 20]));
    const start = r.pick([0, 0, 10, 20]);
    const edges = widths.reduce((acc, w) => [...acc, acc[acc.length - 1] + w], [start]);
    const freq = widths.map((w) => w * r.pick([0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 2, 2.4, 3]));
    return { level, edges, freq: freq.map((f) => Math.round(f * 10) / 10), ask: r.int(0, widths.length - 1), ctx: r.int(0, HIST.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.freq.some((f) => !Number.isInteger(f) || f < 1)) out.push("Whole frequencies.");
    const ws = v.edges.slice(1).map((e, i) => e - v.edges[i]);
    if (new Set(ws).size < 2) out.push("Unequal class widths.");
    if (v.edges[v.edges.length - 1] > 120) out.push("The axis fits the card.");
    if (v.ctx === 1 && v.edges[v.edges.length - 1] > 80) out.push("Cinema ages stop at 80.");
    if (level === 3 && v.freq[v.ask] % 2) out.push("Half the class is whole.");
    if (level === 3 && v.ask === 0) out.push("Level 3 cuts a class after the first.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return num(v.freq[v.ask]);
    if (v.level === 2) return num(sum(v.freq));
    // From the start of the class before up to the middle of the asked class.
    return num(v.freq[v.ask - 1] + v.freq[v.ask] / 2);
  },
  check(v) {
    const area = (i: number, from = v.edges[i], to = v.edges[i + 1]) => Math.round(((v.freq[i] / (v.edges[i + 1] - v.edges[i])) * (to - from)) * 1000) / 1000;
    if (v.level === 1) return num(area(v.ask));
    if (v.level === 2) return num(v.freq.reduce((s, _, i) => s + area(i), 0));
    const mid = (v.edges[v.ask] + v.edges[v.ask + 1]) / 2;
    return num(area(v.ask - 1) + area(v.ask, v.edges[v.ask], mid));
  },
  key: (v) => `${v.level}|${v.edges.join(",")}|${v.freq.join(",")}|${v.ask}|${v.ctx}`,
  features: (v): Features => ({ classes: v.freq.length }),
  show(v): Shown {
    const [, x, about, who] = HIST[v.ctx];
    const before = [text(`The histogram shows information about the ${about}.`), chartItem(histEnvelope(v))];
    if (v.level === 1) return { before, ask: `Work out the number of ${who} with ${v.edges[v.ask]} < *${x}* ≤ ${v.edges[v.ask + 1]}.`, answer: line(histogram.answer(v)) };
    if (v.level === 2) return { before, ask: `Work out the total number of ${who}.`, answer: line(histogram.answer(v)) };
    const mid = (v.edges[v.ask] + v.edges[v.ask + 1]) / 2;
    return { before, ask: `Find an estimate for the number of ${who} with ${v.edges[v.ask - 1]} < *${x}* ≤ ${num(mid)}.`, answer: line(histogram.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a22.06-graph-transformations: A22.06 Simple problems on transformations of graphs (Year 11, Higher). Exam parts: JUN
 * 2019 3H Q15 (a point under f(−x) and f(x) − 3), MOCK SET 03 1H Q18 (y = f(x − 1)).
 * Answer, two ways: the rule for each transformation applied to the point; and a sample function f (a table of
 * values) whose transformed graph is searched for the image.
 */
type TransValues = { level: number; x: number; y: number; t: number[]; a: number[] };
// 0 f(x) + a, 1 f(x + a), 2 f(−x), 3 −f(x)
const TRANS_TEXT = (t: number, a: number) => [`*f*(*x*) ${a < 0 ? "−" : "+"} ${Math.abs(a)}`, `*f*(*x* ${a < 0 ? "−" : "+"} ${Math.abs(a)})`, "*f*(−*x*)", "−*f*(*x*)"][t];
// Level 3: [first, second] transformations with tidy notation: f(−x) + a, −f(x) + a, −f(x + a), f(x + a) + b.
const LEVEL3: readonly [number, number][] = [[2, 0], [3, 0], [1, 3], [1, 0]];
const pm = (a: number) => `${a < 0 ? "−" : "+"} ${Math.abs(a)}`;
function combined(v: { t: number[]; a: number[] }): string {
  const [t0, t1] = v.t, [a0, a1] = v.a;
  if (t0 === 2) return `*f*(−*x*) ${pm(a1)}`;
  if (t0 === 3) return `−*f*(*x*) ${pm(a1)}`;
  if (t1 === 3) return `−*f*(*x* ${pm(a0)})`;
  return `*f*(*x* ${pm(a0)}) ${pm(a1)}`;
}
const move = (t: number, a: number, [x, y]: [number, number]): [number, number] => (t === 0 ? [x, y + a] : t === 1 ? [x - a, y] : t === 2 ? [-x, y] : [x, -y]);
/** y = the right-hand side, kept on one line. */
const eq = (rhs: string) => `*y* = ${rhs}`.replace(/ /g, NB);
export const graphTransform = examFamily<TransValues>({
  id: "a22.06-graph-transformations",
  version: 1,
  objective: "A22.06",
  title: "Transformations of graphs",
  starterForm: true,
  levels: [
    { level: 1, name: "Translations", adds: "The image of a point on *y* = *f*(*x*) + *a* or *y* = *f*(*x* + *a*)." },
    { level: 2, name: "Reflections", adds: "The image of a point on *y* = *f*(−*x*) or *y* = −*f*(*x*)." },
    { level: 3, name: "One after another", adds: "Two transformations on the same point, one after another (JUN 2019 3H Q15)." },
  ],
  draw(r, level) {
    const nz = () => (r.chance(0.5) ? -1 : 1) * r.int(1, 6);
    const pick = (ts: number[]) => r.pick(ts);
    if (level === 1) return { level, x: nz(), y: nz(), t: [pick([0, 1])], a: [nz()] };
    if (level === 2) return { level, x: nz(), y: nz(), t: [pick([2, 3])], a: [0] };
    const combo = r.int(0, LEVEL3.length - 1);
    return { level, x: nz(), y: nz(), t: [...LEVEL3[combo]], a: [LEVEL3[combo][0] === 1 ? nz() : 0, LEVEL3[combo][1] === 0 ? nz() : 0] };
  },
  problems() {
    return [];
  },
  answer(v) {
    let p: [number, number] = [v.x, v.y];
    v.t.forEach((t, i) => (p = move(t, v.a[i], p)));
    return `(${signed(p[0])}, ${signed(p[1])})`;
  },
  check(v) {
    // A sample function through the point (and nowhere else at that height): a table of values, transformed as graphs.
    let table = new Map<number, number>([[v.x, v.y]]);
    v.t.forEach((t, i) => {
      const a = v.a[i], next = new Map<number, number>();
      for (const [x, y] of table) next.set(t === 1 ? x - a : t === 2 ? -x : x, t === 0 ? y + a : t === 3 ? -y : y);
      table = next;
    });
    const [[x, y]] = [...table];
    return `(${signed(x)}, ${signed(y)})`;
  },
  key: (v) => `${v.level}|${v.x}|${v.y}|${v.t.join(",")}|${v.a.join(",")}`,
  features: (v): Features => ({ t: v.t.join("+") }),
  show(v): Shown {
    const P = `(${signed(v.x)}, ${signed(v.y)})`;
    if (v.level < 3) return { ask: `The point *A* ${P} lies on the graph of ${eq("*f*(*x*)")}. Write down the coordinates of the image of *A* on the graph of ${eq(TRANS_TEXT(v.t[0], v.a[0]))}.`, answer: line(graphTransform.answer(v)) };
    return { ask: `The point *A* ${P} lies on the graph of ${eq("*f*(*x*)")}. Write down the coordinates of the image of *A* on the graph of ${eq(combined(v))}.`, answer: line(graphTransform.answer(v)) };
  },
});

export const EXAM_STATS = [probability, productRule, clockTimes, dependentTree, pictogramRead, pieAngles, boxPlot, histogram, graphTransform] as const;
export { gcd };
