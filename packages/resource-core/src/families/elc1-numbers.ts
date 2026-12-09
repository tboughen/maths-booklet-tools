/**
 * Question families for ELC Entry 1, ELC1 Numbers to 20 (slots: /mnt/project-files/a3-worksheets/ELC1/engine-slots.md).
 * Pictures come from the early number tool (kind "early-number"). Booklet profile "elc" (N48): short sentences, no
 * letters for numbers, answers hidden on the pupil copy. Pictures print in colour (N44). Levels go by range first: 1 to 5, 2 to 10, 3 to 20.
 *
 * elc1.read-number    How many dots? (ten frame) / What number is this? (double ten frame or number track)
 * elc1.write-number   Write five as a number. / Write 7 as a word.
 * elc1.count          How many? (a row of objects; to 20 scattered, ticked off)
 * elc1.order          Four numbers in order, smallest first or biggest first, with a number track.
 * elc1.one-more-less  What is one more than 6? / What is one less than 9? (number track, start marked)
 * elc1.compare-rows   Two rows lined up: which has more, fewer, are they the same, how many more.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { newObjects, objectPlaces } from "../../../early-number-core/src/index";

type Item = Card["items"][number];
const NB = " ";
const tidy = (s: string) => s.replace(/ (\S+)$/, `${NB}$1`);
const text = (t: string): Item => ({ type: "text", text: tidy(t) }) as Item;
const line = (answer: string, prefix = ""): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: true }) as Item;
const picture = (items: unknown[], perRow?: number, align?: "left"): Item =>
  ({ type: "diagram", diagram: { tool: "early-number", spec: { items, letters: false, print: "colour", ...(perRow ? { perRow } : {}), ...(align ? { align } : {}) } } }) as unknown as Item;
const card = (items: Item[]): Card => ({ title: "", items }) as Card;

const RANGE: Record<number, [number, number]> = { 1: [0, 5], 2: [0, 10], 3: [11, 20] };
const LEVELS3 = [
  { level: 1, name: "To 5", adds: "Numbers 0 to 5." },
  { level: 2, name: "To 10", adds: "Numbers 0 to 10." },
  { level: 3, name: "To 20", adds: "Teen numbers, 11 to 20." },
] as const;
const inRange = (n: number, level: number, out: string[], least = RANGE[level][0]) => {
  const [lo, hi] = RANGE[level];
  if (n < Math.max(lo, least) || n > hi) out.push(`Level ${level} numbers are ${Math.max(lo, least)} to ${hi}.`);
};

/* Number words, two ways: a list, and built from parts (so a typo in one shows as a disagreement). */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
function builtWord(n: number): string {
  const units = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  if (n < 10) return units[n];
  const special: Record<number, string> = { 10: "ten", 11: "eleven", 12: "twelve", 13: "thir", 15: "fif", 18: "eigh", 20: "twenty" };
  if (n === 10 || n === 11 || n === 12 || n === 20) return special[n];
  return `${special[n] ?? units[n - 10]}teen`;
}

/** A one-row track of 7 squares round `n` (n - 3 to n + 3, moved to stay inside 0 to 20), so "one step right" stays on
 * the row and no other question's answer shows. */
const window7 = (n: number) => { const start = Math.min(Math.max(n - 3, 0), 14); return { start, end: start + 6 }; };

/* ---------- Read a number ---------- */

export type ReadValues = { n: number; picture: "frame" | "double" | "track" };

export const readNumber: QuestionFamily<ReadValues> = {
  id: "elc1.read-number",
  version: 1,
  objective: "ELC1.01",
  title: "Read a number from a picture",
  levels: LEVELS3,
  draw: (r, level) => {
    const [lo, hi] = RANGE[level];
    return { n: r.int(lo, hi), picture: level < 3 ? "frame" : r.pick(["double", "double", "track"] as const) };
  },
  problems(v, level) {
    const out: string[] = [];
    inRange(v.n, level, out);
    if (level < 3 && v.picture !== "frame") out.push("Levels 1 and 2 use one ten frame.");
    if (level === 3 && v.picture === "frame") out.push("Teen numbers need a double ten frame or a track.");
    return out;
  },
  answer: (v) => String(v.n),
  // A second way: count the filled cells of the frame the card draws, or count along the track's window to its hidden square.
  check(v) {
    if (v.picture !== "track") return String(cells(v).split("").filter((c) => c === "a").length);
    // Read the picture the card really draws: step along its squares from the start to the hidden one.
    const pic = readNumber.card(v).items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: { items: { start: number; end: number; hidden: number[] }[] } } };
    const track = pic.diagram.spec.items[0];
    let at = track.start;
    while (at <= track.end && !track.hidden.includes(at)) at++;
    return at <= track.end ? String(at) : "no hidden square";
  },
  key: (v) => `${v.n}|${v.picture}`,
  features: (v) => ({ n: v.n, picture: v.picture }),
  card(v) {
    if (v.picture === "track")
      return card([text("What number is missing?"), picture([{ type: "track", ...window7(v.n), perLine: 7, hidden: [v.n] }])]);
    const ask = v.picture === "frame" ? "How many dots?" : "What number is this?";
    return card([text(ask), picture([{ type: "frame", size: v.picture === "frame" ? 10 : 20, cells: cells(v) }]), line(String(v.n))]);
  },
};
function cells(v: ReadValues): string {
  const size = v.picture === "frame" ? 10 : 20;
  return "a".repeat(v.n) + ".".repeat(size - v.n);
}

/* ---------- Write a number ---------- */

export type WriteValues = { n: number; way: "digit" | "word" };

export const writeNumber: QuestionFamily<WriteValues> = {
  id: "elc1.write-number",
  version: 1,
  objective: "ELC1.01",
  title: "Write a number in figures or words",
  levels: LEVELS3,
  draw: (r, level) => ({ n: r.int(...RANGE[level]), way: r.pick(["digit", "word"] as const) }),
  problems(v, level) {
    const out: string[] = [];
    inRange(v.n, level, out);
    return out;
  },
  answer: (v) => (v.way === "digit" ? String(v.n) : WORDS[v.n]),
  check: (v) => (v.way === "digit" ? String(WORDS.indexOf(builtWord(v.n))) : builtWord(v.n)),
  key: (v) => `${v.n}|${v.way}`,
  features: (v) => ({ n: v.n, way: v.way }),
  card: (v) =>
    v.way === "digit"
      ? card([text(`Write ${WORDS[v.n]} as a number.`), line(String(v.n))])
      : card([text(`Write ${v.n} as a word.`), line(WORDS[v.n])]),
};

/* ---------- Count objects ---------- */

export type CountValues = { n: number; object: "counter" | "cube" | "star" | "ball" | "pencil"; arrange: "row" | "fives" | "scatter"; seed: number };

export const countObjects: QuestionFamily<CountValues> = {
  id: "elc1.count",
  version: 1,
  objective: "ELC1.03",
  title: "Count objects",
  levels: [
    { level: 1, name: "To 5, in a row", adds: "Up to 5 objects in a line." },
    { level: 2, name: "To 10, in a row", adds: "4 to 10 objects in a line, or a row of ten in two fives." },
    { level: 3, name: "To 20, scattered", adds: "11 to 20 objects scattered: pupils tick each one as they count." },
  ],
  draw: (r, level) => ({
    n: level === 1 ? r.int(1, 5) : level === 2 ? r.int(4, 10) : r.int(11, 20),
    object: r.pick(["counter", "cube", "star", "ball", "pencil"] as const),
    arrange: level === 3 ? "scatter" : level === 2 && r.chance(0.2) ? "fives" : "row",
    seed: r.int(1, 999),
  }),
  problems(v, level) {
    const out: string[] = [];
    if (level === 3 && v.arrange !== "scatter") out.push("Level 3 objects are scattered.");
    if (level < 3 && v.arrange === "scatter") out.push("Levels 1 and 2 are lined up.");
    if (v.arrange === "fives" && v.n !== 10) out.push("The fives layout holds exactly 10.");
    return out;
  },
  answer: (v) => String(v.n),
  // A second way: count the places the early number tool really draws for this picture.
  check: (v) => String(objectPlaces({ ...newObjects("count", v.n, v.object), arrange: v.arrange, box: v.arrange === "scatter", seed: v.seed }).places.length),
  key: (v) => `${v.n}|${v.object}|${v.arrange}`,
  features: (v) => ({ n: v.n, object: v.object, arrange: v.arrange, fives: v.arrange === "fives" }),
  card(v) {
    const ask = v.arrange === "scatter" ? ["Tick each one as you count it.", "How many?"] : ["How many?"];
    return card([...ask.map(text), picture([{ type: "objects", object: v.object, count: v.n, arrange: v.arrange, box: v.arrange === "scatter", seed: v.seed }]), line(String(v.n))]);
  },
};

/* ---------- Order numbers ---------- */

export type OrderValues = { nums: [number, number, number, number]; way: "up" | "down" };

export const orderNumbers: QuestionFamily<OrderValues> = {
  id: "elc1.order",
  version: 1,
  objective: "ELC1.04",
  title: "Order numbers",
  columns: 1,
  levels: [
    { level: 1, name: "To 10", adds: "Four different numbers up to 10, with a 0 to 10 track." },
    { level: 2, name: "To 20", adds: "Up to 20, at least one teen and one single digit, with a 1 to 20 track in two rows of ten." },
  ],
  draw: (r, level) => {
    const hi = level === 1 ? 10 : 20;
    const pool = r.shuffle(Array.from({ length: hi + 1 }, (_, i) => i)).slice(0, 4);
    return { nums: pool as OrderValues["nums"], way: r.pick(["up", "down"] as const) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (new Set(v.nums).size !== 4) out.push("The four numbers are different.");
    if (level === 1 && v.nums.some((n) => n > 10)) out.push("Level 1 numbers are 0 to 10.");
    if (level === 2) {
      if (!v.nums.some((n) => n >= 11) || !v.nums.some((n) => n <= 9)) out.push("Level 2 has a teen and a single digit.");
      if (v.nums.filter((n) => n >= 10).length < 2) out.push("Level 2 has at least two numbers of 10 or more.");
      if (v.nums.includes(0)) out.push("Level 2's track starts at 1.");
    }
    const sorted = [...v.nums].sort((a, b) => a - b);
    if (sorted.every((n, i) => n === v.nums[i]) || sorted.reverse().every((n, i) => n === v.nums[i])) out.push("The numbers are not already in order.");
    return out;
  },
  answer: (v) => [...v.nums].sort((a, b) => (v.way === "up" ? a - b : b - a)).join(", "),
  // A second way: walk along the number track and pick the numbers up as you pass them.
  check(v) {
    const passed: number[] = [];
    for (let k = 0; k <= 20; k++) if (v.nums.includes(k)) passed.push(k);
    return (v.way === "up" ? passed : passed.reverse()).join(", ");
  },
  key: (v) => `${[...v.nums].sort((a, b) => a - b).join(",")}|${v.way}`,
  features: (v) => ({ way: v.way, teens: v.nums.filter((n) => n >= 11).length }),
  card(v) {
    const order = [...v.nums].sort((a, b) => (v.way === "up" ? a - b : b - a));
    const hi = Math.max(...v.nums) > 10 ? 20 : 10;
    return card([
      text(`Write these numbers in order, ${v.way === "up" ? "smallest" : "biggest"} first.`),
      text(v.nums.join(`${NB}${NB}${NB}${NB}`)),
      // One row 0 to 10; to 20, two rows of ten (1 to 10 over 11 to 20) read like a book. One card across.
      picture([hi === 10 ? { type: "track", start: 0, end: 10, perLine: 11 } : { type: "track", start: 1, end: 20, perLine: 10 }]),
      // One answer frame of four short blanks: fits a half-width card on one line, no commas to give the count away.
      { type: "answerLine", prefix: "", suffix: "", answer: "", inline: false, blanks: order.map((n) => ({ before: "", answer: String(n) })) } as unknown as Item,
    ]);
  },
};

/* ---------- One more, one less ---------- */

export type MoreLessValues = { n: number; way: "more" | "less" };

export const oneMoreLess: QuestionFamily<MoreLessValues> = {
  id: "elc1.one-more-less",
  version: 1,
  objective: "ELC1.05",
  title: "One more and one less",
  levels: [
    { level: 1, name: "To 10", adds: "Starts 1 to 10, on a 7-square track round the start." },
    { level: 2, name: "To 20", adds: "Teen starts, on a 7-square track round the start." },
  ],
  draw: (r, level) => ({ n: level === 1 ? r.int(1, 10) : r.int(11, 19), way: r.pick(["more", "less"] as const) }),
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && (v.n < 1 || v.n > 10)) out.push("Level 1 starts 1 to 10.");
    if (level === 2 && (v.n < 11 || v.n > 19)) out.push("Level 2 starts 11 to 19.");
    return out;
  },
  answer: (v) => String(v.way === "more" ? v.n + 1 : v.n - 1),
  // A second way: count along the track one square from the start.
  check(v) {
    const track = Array.from({ length: 21 }, (_, i) => i);
    return String(track[track.indexOf(v.n) + (v.way === "more" ? 1 : -1)]);
  },
  key: (v) => `${v.n}|${v.way}`,
  features: (v) => ({ n: v.n, way: v.way }),
  card(v) {
    const ans = v.way === "more" ? v.n + 1 : v.n - 1;
    // The whole track shows with the answer's square hidden, so the picture never gives it away.
    return card([
      text(`What is one ${v.way} than ${v.n}?`),
      picture([{ type: "track", ...window7(v.n), perLine: 7, hidden: [ans], ringed: [v.n] }]),
      line(String(ans)),
    ]);
  },
};

/* ---------- Compare two rows ---------- */

export type CompareValues = { top: number; bottom: number; pair: number; ask: "more" | "fewer" | "same" | "howMany" };

// Each row is named by the object it draws, so the words match the picture.
const PAIRS = [
  ["balls", "counters", "ball", "counter"],
  ["cubes", "stars", "cube", "star"],
  ["counters", "cubes", "counter", "cube"],
  ["stars", "pencils", "star", "pencil"],
] as const;

export const compareRows: QuestionFamily<CompareValues> = {
  id: "elc1.compare-rows",
  version: 2, // 9 Dec: rows named by the objects drawn (was apples, cats ...)
  objective: "ELC1.05",
  title: "Compare two rows",
  levels: [
    { level: 1, name: "To 10", adds: "Two rows of up to 10 lined up one under the other." },
    { level: 2, name: "How many more", adds: "Pupils find how many more by matching the rows." },
  ],
  draw: (r, level) => {
    const ask = level === 2 ? "howMany" : r.pick(["more", "fewer", "same"] as const);
    const gap = r.int(1, 5);
    const top = ask === "howMany" ? r.int(gap + 1, 10) : r.int(2, 10);
    // "Are they the same?" is yes half the time; otherwise the rows differ by 1 to 5, evenly.
    const bottom = ask === "same" && r.chance(0.5) ? top : ask === "howMany" ? top - gap : top + r.pick([-1, 1]) * r.int(1, ask === "same" ? 2 : 5);
    return { top, bottom, pair: r.int(0, 3), ask };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 2) !== (v.ask === "howMany")) out.push(level === 2 ? "Level 2 asks how many more." : "Level 1 asks more, fewer or the same.");
    if (v.ask !== "same" && v.top === v.bottom) out.push("The rows differ unless the question asks if they are the same.");
    if (v.bottom < 1 || v.bottom > 10) out.push("Each row holds 1 to 10.");
    if (v.ask === "howMany" && v.top <= v.bottom) out.push("How many more: the top row has more.");
    if (v.ask !== "same" && Math.abs(v.top - v.bottom) > 5) out.push("The rows differ by at most 5.");
    return out;
  },
  answer(v) {
    const [a, b] = PAIRS[v.pair];
    if (v.ask === "same") return v.top === v.bottom ? "Yes" : "No";
    if (v.ask === "howMany") return String(v.top - v.bottom);
    const topWins = v.ask === "more" ? v.top > v.bottom : v.top < v.bottom;
    return topWins ? a : b;
  },
  // A second way: pair the objects off one by one and see what is left over.
  check(v) {
    const [a, b] = PAIRS[v.pair];
    let t = v.top, u = v.bottom;
    while (t > 0 && u > 0) { t--; u--; }
    if (v.ask === "same") return t === 0 && u === 0 ? "Yes" : "No";
    if (v.ask === "howMany") return String(t);
    return v.ask === "more" ? (t > 0 ? a : b) : (t > 0 ? b : a);
  },
  key: (v) => `${v.top}|${v.bottom}|${v.pair}|${v.ask}`,
  features: (v) => ({ ask: v.ask, pair: v.pair }),
  card(v) {
    const [a, b, oa, ob] = PAIRS[v.pair];
    const ask = v.ask === "more" ? "Which row has more?" : v.ask === "fewer" ? "Which row has fewer?" : v.ask === "same" ? `Are there the same number of ${a} and ${b}? Yes or no.` : `How many more ${a} than ${b}?`;
    return card([
      text(ask),
      picture([
        { type: "objects", object: oa, count: v.top, arrange: "row", label: a },
        { type: "objects", object: ob, count: v.bottom, arrange: "row", label: b },
      ], 1, "left"),
      line(compareRows.answer(v)),
    ]);
  },
};
