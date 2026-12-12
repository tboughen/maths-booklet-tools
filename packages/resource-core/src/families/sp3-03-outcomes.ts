/**
 * Question families for SP3.03 (Year 8): list all the outcomes for an experiment, including tables and systematic
 * listing. One event only (Tim, 16 Nov 2026: no sample space for two events, that is SP5); no probability is worked
 * out (SP3.04); combinations are counted from the list, never by multiplying (SP9.02).
 *
 * - sp3.03-list-outcomes: list each different outcome of one event once (letter cards, dice faces, spinners, bags),
 *   then the outcomes that make an event happen ("even numbers").
 * - sp3.03-outcome-table: a table for one event, each outcome once with how many give it; then a missing count from
 *   the total.
 * - sp3.03-systematic-list: combinations of two choices, then orders and numbers made from cards.
 *
 * Pictures: spinners, dice and bags by the probability-objects tool; cards and tables as booklet tables.
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { answerLine, card, text, working } from "./gm8-helpers";
import { FILL, bag, cardsRow, list, objects, ordinaryDice, outcomeTable, spinner } from "./sp3-helpers";

type Item = Card["items"][number];
const COLOUR: Record<string, string> = { R: "red", B: "blue", G: "green", Y: "yellow" };
const COLOUR_LETTERS = ["R", "B", "G", "Y"] as const;
const listLine = (prefix: string, answer: string): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: false }) as Item;

/** The colour key in the order the colours first appear: "R is red, G is green and B is blue." */
function colourKey(letters: readonly string[]): string {
  const seen = letters.filter((x, i) => letters.indexOf(x) === i);
  const parts = seen.map((l) => `${l} is ${COLOUR[l]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}.` : `${parts[0]}.`;
}

/** Each different label once, in the order met (first way: keep a label only where it first appears). */
const firstSeen = (xs: readonly string[]) => xs.filter((x, i) => xs.indexOf(x) === i);
/** The same list a second way: walk along and add a label not already written. */
function walkOnce(xs: readonly string[]): string[] {
  const out: string[] = [];
  for (const x of xs) if (!out.includes(x)) out.push(x);
  return out;
}
const word = (label: string, colours: boolean) => (colours ? COLOUR[label] : label);

/* ------------------------------------------------------------------------------------------------------------ */
/* sp3.03-list-outcomes                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

// Words with repeated letters, six letters at most (one row of cards). PEPPER is the booklet's Our turn.
const WORDS = ["BANANA", "CHEESE", "LETTER", "COFFEE", "PUPPET", "BUBBLE", "TOFFEE", "ACCESS", "GOGGLE", "KITTEN", "PARROT", "RABBIT", "COOKIE", "MAMMAL", "BOTTLE", "TEETH", "APPLE", "SWEETS", "ADDED", "LEVEL", "SEESAW"] as const;

export type Rule = "even" | "odd" | "greater" | "less" | "multiple";
export type ListValues =
  | { mode: "cards"; labels: string[] }
  | { mode: "dice"; labels: string[] }
  | { mode: "spinner"; labels: string[]; colours: boolean }
  | { mode: "bag"; groups: [string, number][] }
  | { mode: "event"; object: "dice" | "spinner"; n: number; rule: Rule; k: number };

const RULE_TEXT: Record<Rule, (k: number) => string> = {
  even: () => "even numbers",
  odd: () => "odd numbers",
  greater: (k) => `greater than ${k}`,
  less: (k) => `less than ${k}`,
  multiple: () => "multiples of 3",
};
const meets = (rule: Rule, k: number, x: number) =>
  rule === "even" ? x % 2 === 0 : rule === "odd" ? x % 2 === 1 : rule === "greater" ? x > k : rule === "less" ? x < k : x % 3 === 0;
/** The outcomes that meet the rule, counted up a second way (stepping), not by testing each number. */
function stepped(rule: Rule, k: number, n: number): number[] {
  const out: number[] = [];
  const [start, step, end] =
    rule === "even" ? [2, 2, n] : rule === "odd" ? [1, 2, n] : rule === "greater" ? [k + 1, 1, n] : rule === "less" ? [1, 1, k - 1] : [3, 3, n];
  for (let x = start; x <= end; x += step) out.push(x);
  return out;
}

/** Labels for a spinner with `sectors` sections and `kinds` different outcomes, each at least once. */
function spread(r: Random, pool: readonly string[], kinds: number, size: number): string[] {
  const chosen = r.shuffle(pool).slice(0, kinds);
  const labels = [...chosen, ...Array.from({ length: size - kinds }, () => r.pick(chosen))];
  return r.shuffle(labels);
}

function listOutcomesOf(v: ListValues): string[] {
  if (v.mode === "bag") return v.groups.map(([l]) => COLOUR[l]);
  if (v.mode === "event") return Array.from({ length: v.n }, (_, i) => i + 1).filter((x) => meets(v.rule, v.k, x)).map(String);
  const colours = v.mode === "spinner" && v.colours;
  const labels = /\d/.test(v.labels[0]) ? [...v.labels].sort() : v.labels;
  return firstSeen(labels).map((l) => word(l, colours));
}

export const listOutcomes: QuestionFamily<ListValues> = {
  id: "sp3.03-list-outcomes",
  version: 2, // 10 Dec: N47 gaps in listed answers
  objective: "SP3.03",
  title: "List the outcomes of one event",
  levels: [
    { level: 1, name: "Cards and dice faces", adds: "A row of letter cards or a dice's six faces: write each different outcome once." },
    { level: 2, name: "Spinners and bags", adds: "Go round a spinner or through a bag one colour at a time; repeated sections are one outcome." },
    { level: 3, name: "Outcomes for an event", adds: "List only the outcomes that make an event happen, such as even numbers on a dice." },
  ],

  draw(r, level) {
    if (level === 1) {
      if (r.chance(0.6)) return { mode: "cards", labels: [...r.pick(WORDS)] };
      const numbers = r.chance(0.5);
      const pool = numbers ? ["1", "2", "3", "4", "5", "6"] : ["A", "B", "C", "D"];
      const faces = spread(r, pool, r.int(2, 4), 6);
      return { mode: "dice", labels: numbers ? faces.sort() : faces };
    }
    if (level === 2) {
      if (r.chance(0.35)) {
        const colours = r.shuffle(COLOUR_LETTERS).slice(0, r.int(2, 4));
        return { mode: "bag", groups: colours.map((c) => [c, r.int(1, 5)] as [string, number]) };
      }
      const colours = r.chance(0.5);
      const pool = colours ? COLOUR_LETTERS : ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
      const size = r.int(5, 8);
      return { mode: "spinner", labels: spread(r, pool, r.int(2, Math.min(4, size - 2)), size), colours };
    }
    const object = r.chance(0.5) ? "dice" : "spinner";
    const n = object === "dice" ? 6 : r.int(5, 8);
    const rule = r.pick(["even", "odd", "greater", "less", "multiple"] as const);
    return { mode: "event", object, n, rule, k: rule === "greater" ? r.int(1, n - 2) : rule === "less" ? r.int(3, n) : 0 };
  },

  problems(v, level) {
    const out: string[] = [];
    const want = level === 1 ? ["cards", "dice"] : level === 2 ? ["spinner", "bag"] : ["event"];
    if (!want.includes(v.mode)) out.push("The question type belongs to another level.");
    if (v.mode === "cards" || v.mode === "dice" || v.mode === "spinner") {
      const kinds = new Set(v.labels).size;
      if (kinds === v.labels.length) out.push("Some outcome repeats, so pupils must write it once.");
      if (kinds < 2 || kinds > 5) out.push("Two to five different outcomes.");
    }
    if (v.mode === "bag" && v.groups.reduce((a, [, c]) => a + c, 0) < 5) out.push("The bag has at least 5 counters.");
    if (v.mode === "event") {
      const n = listOutcomesOf(v).length;
      if (n < 2 || n >= v.n) out.push("At least two outcomes make the event happen, and not every outcome does.");
    }
    return out;
  },

  answer: (v) => list(listOutcomesOf(v)),

  check(v) {
    if (v.mode === "bag") return list(walkOnce(v.groups.flatMap(([l, c]) => Array.from({ length: c }, () => COLOUR[l]))));
    if (v.mode === "event") return list(stepped(v.rule, v.k, v.n));
    const colours = v.mode === "spinner" && v.colours;
    const labels = /\d/.test(v.labels[0]) ? [...v.labels].sort((a, b) => Number(a) - Number(b)) : v.labels;
    return list(walkOnce(labels.map((l) => word(l, colours))));
  },

  key: (v) => (v.mode === "bag" ? `bag|${v.groups.map((g) => g.join("")).join(",")}` : v.mode === "event" ? `event|${v.n}|${v.rule}|${v.k}` : `${v.mode}|${v.labels.join("")}`),
  features: (v) => ({
    object: v.mode === "event" ? v.object : v.mode,
    outcomes: v.mode === "event" ? v.rule : v.mode === "bag" ? v.groups.length : new Set(v.labels).size,
    labels: v.mode === "bag" || (v.mode === "spinner" && v.colours) ? "colours" : v.mode === "cards" || (v.mode === "dice" && /[A-Z]/.test(v.labels[0])) ? "letters" : "numbers",
  }),

  card(v) {
    const ans = list(listOutcomesOf(v));
    if (v.mode === "cards" || v.mode === "dice") {
      const intro = v.mode === "cards" ? "One of these cards is taken at random." : "A dice has these six faces. It is rolled once.";
      return card([text(`${intro} List all the possible outcomes.`), cardsRow(v.labels), working(8), listLine("Outcomes:", ans)]);
    }
    if (v.mode === "spinner") {
      const intro = v.colours ? `This spinner is spun once. ${colourKey(v.labels)} List all the possible outcomes.` : "This spinner is spun once. List all the possible outcomes.";
      return card([text(intro), objects(spinner(v.labels, v.labels.map((l) => (v.colours ? FILL[l] : "none")))), working(8), listLine("Outcomes:", ans)]);
    }
    if (v.mode === "bag") {
      const total = v.groups.reduce((a, [, c]) => a + c, 0);
      return card([
        text(`A counter is taken at random from this bag. ${colourKey(v.groups.map(([l]) => l))} List all the possible outcomes.`),
        objects(bag(v.groups, Math.min(5, total))),
        working(8),
        listLine("Outcomes:", ans),
      ]);
    }
    const thing = v.object === "dice" ? "This ordinary dice is rolled once." : "This spinner is spun once.";
    const picture = v.object === "dice" ? objects(ordinaryDice()) : objects(spinner(Array.from({ length: v.n }, (_, i) => String(i + 1))));
    return card([text(`${thing} List the outcomes that are ${RULE_TEXT[v.rule](v.k)}.`), picture, working(8), listLine("Outcomes:", ans)]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* sp3.03-outcome-table                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

export type TableValues = {
  /** What is spun, taken or rolled. Level 3 is a bag told in words (no picture, which would give the count away). */
  source: "spinner" | "bag" | "cards" | "dice";
  /** Every section, card or face (spinner, cards, dice); for a bag, one letter per counter in colour order. */
  labels: string[];
  /** Level 3: the place in the table whose count is missing. */
  missing?: number;
  /** Level 3: what the counters are. */
  thing?: number;
};
const THINGS = [["counters", "a bag"], ["sweets", "a jar"], ["beads", "a box"], ["marbles", "a bag"]] as const;

/** The outcomes in table order and how many give each (first way: count each outcome's places). */
function tally(v: TableValues): [string, number][] {
  // Numbers go up in order ("up the numbers"); letters and colours in the order met.
  const order = /\d/.test(v.labels[0]) ? [...new Set(v.labels)].sort() : firstSeen(v.labels);
  return order.map((o) => [o, v.labels.filter((x) => x === o).length]);
}
const tableWord = (v: TableValues, o: string) => (v.source === "bag" || (v.source === "spinner" && o in COLOUR) ? COLOUR[o] : o);
const isColourSpinner = (v: TableValues) => v.source === "spinner" && v.labels.every((l) => l in COLOUR);

export const oneEventTable: QuestionFamily<TableValues> = {
  id: "sp3.03-outcome-table",
  version: 2, // 10 Dec: answers as "red: 3" with N47 gaps
  objective: "SP3.03",
  title: "A table for one event",
  levels: [
    { level: 1, name: "Outcomes given", adds: "The outcomes are in the top row: count how many give each." },
    { level: 2, name: "Make the whole table", adds: "Write each different outcome once along the top, then how many give it." },
    { level: 3, name: "Missing count", adds: "The total and every other count are given: work back to the missing one." },
  ],

  draw(r, level) {
    if (level === 3) {
      const colours = r.shuffle(COLOUR_LETTERS).slice(0, r.int(3, 4));
      const labels = colours.flatMap((c) => Array.from({ length: r.int(1, 9) }, () => c));
      return { source: "bag", labels, missing: r.int(0, colours.length - 1), thing: r.int(0, THINGS.length - 1) };
    }
    const source = r.pick(level === 1 ? (["spinner", "bag"] as const) : (["spinner", "bag", "cards", "dice"] as const));
    if (source === "cards") return { source, labels: [...r.pick(WORDS)] };
    if (source === "dice") {
      const numbers = r.chance(0.6);
      const faces = spread(r, numbers ? ["1", "2", "3", "4", "5", "6"] : ["A", "B", "C", "D"], r.int(2, 4), 6);
      return { source, labels: numbers ? faces.sort() : faces };
    }
    if (source === "bag") {
      const colours = r.shuffle(COLOUR_LETTERS).slice(0, r.int(2, 4));
      return { source, labels: colours.flatMap((c) => Array.from({ length: r.int(1, 5) }, () => c)) };
    }
    const colours = r.chance(0.5);
    const size = r.int(5, 8);
    return { source, labels: spread(r, colours ? COLOUR_LETTERS : ["1", "2", "3", "4", "5", "6", "7", "8"], r.int(2, Math.min(4, size - 2)), size) };
  },

  problems(v, level) {
    const out: string[] = [];
    if ((level === 3) !== (v.missing !== undefined)) out.push("Only level 3 has a missing count.");
    const t = tally(v);
    if (t.length < 2 || t.length > 5) out.push("Two to five outcomes, so the table fits one row.");
    if (level < 3 && t.every(([, n]) => n === 1)) out.push("Some outcome comes up more than once.");
    if (level === 3 && (v.labels.length < 10 || v.labels.length > 30)) out.push("The total is 10 to 30.");
    if (level < 3 && v.source === "bag" && v.labels.length > 20) out.push("A bag drawn on the card holds at most 20 counters.");
    return out;
  },

  answer(v) {
    const t = tally(v);
    if (v.missing !== undefined) return String(t[v.missing][1]);
    return list(t.map(([o, n]) => `${tableWord(v, o)}: ${n}`));
  },

  // A second way: sort every label, then count each run of equal labels; level 3 takes the others from the total.
  check(v) {
    const runs = new Map<string, number>();
    for (const l of [...v.labels].sort()) runs.set(l, (runs.get(l) ?? 0) + 1);
    const order = /\d/.test(v.labels[0]) ? [...runs.keys()] : walkOnce(v.labels);
    if (v.missing !== undefined) {
      const others = order.filter((_, i) => i !== v.missing).reduce((a, o) => a + (runs.get(o) ?? 0), 0);
      return String(v.labels.length - others);
    }
    return list(order.map((o) => `${tableWord(v, o)}: ${runs.get(o)}`));
  },

  key: (v) => `${v.source}|${v.labels.join("")}|${v.missing ?? ""}`,
  features: (v) => ({ source: v.source, outcomes: tally(v).length, labels: v.source === "bag" || isColourSpinner(v) ? "colours" : /\d/.test(v.labels[0]) ? "numbers" : "letters" }),

  card(v, _t, level) {
    const t = tally(v);
    const words = t.map(([o]) => tableWord(v, o));
    const counts = t.map(([, n]) => String(n));
    const label = v.source === "bag" || isColourSpinner(v) ? "Colour" : v.source === "cards" ? "Letter" : "Outcome";
    if (v.missing !== undefined) {
      const [things, holder] = THINGS[v.thing ?? 0];
      return card([
        text(`There are ${v.labels.length} ${things} in ${holder}. The table shows how many there are of each colour.`),
        outcomeTable("Colour", words, "How many", counts.map((c, i) => (i === v.missing ? "" : c))),
        text(`How many ${words[v.missing]} ${things} are there?`),
        working(14),
        answerLine(String(t[v.missing][1])),
      ]);
    }
    const head = level === 1 ? words : words.map((w) => `[${w}]`);
    const table = outcomeTable(label, head, "How many", counts.map((c) => `[${c}]`));
    const done = "Complete the table.";
    if (v.source === "spinner")
      return card([text(`This spinner is spun once. ${isColourSpinner(v) ? `${colourKey(v.labels)} ` : ""}${done}`), objects(spinner(v.labels, v.labels.map((l) => (isColourSpinner(v) ? FILL[l] : "none")))), table]);
    if (v.source === "bag") {
      const groups = t.map(([o, n]) => [o, n] as [string, number]);
      return card([text(`A counter is taken at random from this bag. ${colourKey(v.labels)} ${done}`), objects(bag(groups, Math.min(5, v.labels.length))), table]);
    }
    if (v.source === "cards") return card([text(`One of these cards is taken at random. ${done}`), cardsRow(v.labels), table]);
    return card([text(`A dice has these six faces. It is rolled once. ${done}`), cardsRow(v.labels), table]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* sp3.03-systematic-list                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// Two choices: [first sentence, second sentence, what is chosen, first choices, second choices]. No letter is in both
// lists. None is a context the SP3.03 booklet already uses (café, hat and scarf, pizza, ice cream, soup and melon).
type Menu = readonly [(a: string) => string, (b: string) => string, string, readonly (readonly [string, string])[], readonly (readonly [string, string])[]];
const MENUS: readonly Menu[] = [
  [(a) => `A sandwich is made with ${a} bread.`, (b) => `The filling is ${b}.`, "one bread and one filling", [["white", "W"], ["brown", "B"], ["seeded", "S"]], [["cheese", "C"], ["egg", "E"], ["ham", "H"], ["tuna", "T"]]],
  [(a) => `A phone case is ${a}.`, (b) => `Its pattern is ${b}.`, "one colour and one pattern", [["red", "R"], ["black", "K"], ["white", "W"]], [["stripes", "S"], ["dots", "D"], ["stars", "T"], ["plain", "P"]]],
  [(a) => `A family can travel by ${a}.`, (b) => `They can stay in ${b}.`, "one way to travel and one place to stay", [["car", "C"], ["train", "T"], ["bus", "B"]], [["a hotel", "H"], ["a flat", "F"], ["a caravan", "V"], ["a lodge", "L"]]],
  [(a) => `Breakfast is ${a}.`, (b) => `The drink is ${b}.`, "one food and one drink", [["cereal", "C"], ["toast", "T"], ["porridge", "P"]], [["orange juice", "O"], ["milk", "M"], ["water", "W"], ["apple juice", "A"]]],
  [(a) => `An after-school club offers ${a}.`, (b) => `It runs on ${b}.`, "one sport and one day", [["tennis", "T"], ["hockey", "H"], ["golf", "G"]], [["Monday", "M"], ["Wednesday", "W"], ["Friday", "F"], ["Saturday", "S"]]],
  [(a) => `A burger is ${a}.`, (b) => `It comes with ${b}.`, "one burger and one side", [["beef", "B"], ["chicken", "C"], ["veggie", "V"]], [["fries", "F"], ["salad", "S"], ["corn", "N"], ["rice", "R"]]],
  [(a) => `A new car is ${a}.`, (b) => `Its engine is ${b}.`, "one colour and one engine", [["silver", "S"], ["blue", "B"], ["red", "R"]], [["petrol", "P"], ["diesel", "D"], ["electric", "E"], ["hybrid", "H"]]],
];
const CHOOSERS = ["Amir", "Leah", "Omar", "Ruby", "Tariq", "Isla", "Dan", "Mei", "Zoe", "Kofi"] as const;
const NAMES = [["Asha", "A"], ["Ben", "B"], ["Cal", "C"], ["Dev", "D"], ["Ella", "E"], ["Finn", "F"], ["Gina", "G"], ["Hal", "H"], ["Jo", "J"], ["Kim", "K"], ["Mo", "M"], ["Nia", "N"], ["Priya", "P"], ["Raj", "R"], ["Sam", "S"], ["Tom", "T"]] as const;

export type SystematicValues =
  | { kind: "menu"; menu: number; firsts: number[]; seconds: number[]; who?: number }
  | { kind: "race"; people: number[] }
  | { kind: "captain"; people: number[] }
  | { kind: "digits3" | "digits2"; digits: number[] }
  | { kind: "start"; letters: string[] };

const join2 = (xs: readonly string[]) => (xs.length === 2 ? `${xs[0]} or ${xs[1]}` : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);
const named = (pairs: readonly (readonly [string, string])[]) => join2(pairs.map(([w, l]) => `${w} (${l})`));

/** The items whose orders are listed, as one-character codes, in the order given. */
function codes(v: SystematicValues): string[] {
  if (v.kind === "race" || v.kind === "captain") return v.people.map((i) => NAMES[i][1]);
  if (v.kind === "digits3" || v.kind === "digits2") return v.digits.map(String);
  if (v.kind === "start") return v.letters;
  return [];
}
/** How many places each listed item fills. */
const places = (v: SystematicValues) => (v.kind === "race" || v.kind === "digits3" ? 3 : v.kind === "start" ? 4 : 2);

/** First way: fix the first choice, run through the rest (nested loops in the given order). */
function systematic(v: SystematicValues): string[] {
  if (v.kind === "menu") {
    const [, , , A, B] = MENUS[v.menu];
    return v.firsts.flatMap((i) => v.seconds.map((j) => A[i][1] + B[j][1]));
  }
  const xs = codes(v);
  const k = places(v);
  const out: string[] = [];
  const walk = (prefix: string[], left: string[]) => {
    if (prefix.length === k) { out.push(prefix.join("")); return; }
    for (const x of left) walk([...prefix, x], left.filter((y) => y !== x));
  };
  if (v.kind === "start") walk([xs[0]], xs.slice(1));
  else walk([], xs);
  return out;
}

export const systematicList: QuestionFamily<SystematicValues> = {
  id: "sp3.03-systematic-list",
  version: 3, // 10 Dec: new contexts and names, no helping labels, N47 gaps (v2: four-card starts inside the letter list)
  objective: "SP3.03",
  title: "List outcomes systematically",
  levels: [
    { level: 1, name: "Two choices", adds: "One from each of two lists: fix the first choice, go through the second, then change the first." },
    { level: 2, name: "Orders and numbers", adds: "Orders of people or cards, and numbers made from digit cards: fix the first place, then the next." },
  ],

  draw(r, level) {
    if (level === 1) {
      const menu = r.int(0, MENUS.length - 1);
      const m = r.int(2, 3), n = r.int(2, 4);
      return { kind: "menu", menu, firsts: r.shuffle([0, 1, 2]).slice(0, m).sort(), seconds: r.shuffle([0, 1, 2, 3]).slice(0, n).sort(), who: r.int(0, CHOOSERS.length - 1) };
    }
    const kind = r.pick(["race", "captain", "digits3", "digits2", "start"] as const);
    if (kind === "race") return { kind, people: r.shuffle(NAMES.map((_, i) => i)).slice(0, 3).sort((a, b) => a - b) };
    if (kind === "captain") return { kind, people: r.shuffle(NAMES.map((_, i) => i)).slice(0, r.int(3, 4)).sort((a, b) => a - b) };
    if (kind === "start") {
      const start = r.int(0, 19); // four letters in a row from the 23-letter list
      return { kind, letters: Array.from({ length: 4 }, (_, i) => "ABCDEFGHJKMNPQRSTUVWXYZ"[start + i]) };
    }
    return { kind, digits: r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort() };
  },

  problems(v, level) {
    const out: string[] = [];
    if ((level === 1) !== (v.kind === "menu")) out.push("The question type belongs to another level.");
    if (v.kind === "menu" && v.firsts.length * v.seconds.length < 4) out.push("At least four combinations.");
    if (v.kind === "menu" && v.firsts.length * v.seconds.length > 9) out.push("At most nine combinations, so the list fits its lines.");
    return out;
  },

  answer: (v) => list(systematic(v)),

  // A second way: every arrangement of the codes, found by swapping (Heap's method), kept when it fits, then put in
  // the order a systematic list gives (by each place's position in the list given).
  check(v) {
    if (v.kind === "menu") {
      const [, , , A, B] = MENUS[v.menu];
      const n = v.seconds.length;
      return list(Array.from({ length: v.firsts.length * n }, (_, i) => A[v.firsts[Math.floor(i / n)]][1] + B[v.seconds[i % n]][1]));
    }
    const xs = codes(v), k = places(v);
    const found = new Set<string>();
    const a = [...xs];
    const heap = (m: number) => {
      if (m === 1) { found.add(a.slice(0, k).join("")); return; }
      for (let i = 0; i < m; i++) {
        heap(m - 1);
        const j = m % 2 ? 0 : i;
        [a[j], a[m - 1]] = [a[m - 1], a[j]];
      }
    };
    heap(a.length);
    const rank = (s: string) => [...s].reduce((acc, c) => acc * 10 + xs.indexOf(c), 0);
    const kept = [...found].filter((s) => v.kind !== "start" || s[0] === xs[0]).sort((p, q) => rank(p) - rank(q));
    return list(kept);
  },

  key: (v) => (v.kind === "menu" ? `menu|${v.menu}|${v.firsts.join("")}|${v.seconds.join("")}` : `${v.kind}|${codes(v).join("")}`),
  features: (v) => ({ kind: v.kind, count: systematic(v).length }),

  card(v) {
    const all = systematic(v);
    const count = String(all.length);
    // N47: plain dotted lines, always three, the list shared out over them, so the layout never tells pupils how many
    // outcomes or first choices there are; no helping labels (an aided version is a hand-written card).
    const per = Math.ceil(all.length / 3);
    const rows = () => [0, 1, 2].map((i) => listLine("", list(all.slice(i * per, (i + 1) * per))));
    if (v.kind === "menu") {
      const [first, second, what, A, B] = MENUS[v.menu];
      const firsts = v.firsts.map((i) => A[i]), seconds = v.seconds.map((j) => B[j]);
      return card([
        text(`${first(named(firsts))} ${second(named(seconds))} ${CHOOSERS[v.who ?? 0]} chooses ${what}. List all the possible combinations.`),
        ...rows(),
        answerLine(count, "", "Number of combinations ="),
      ]);
    }
    if (v.kind === "race") {
      const ps = v.people.map((i) => NAMES[i]);
      return card([text(`${ps[0][0]}, ${ps[1][0]} and ${ps[2][0]} run a race. ${ps.map((p) => p[1]).join(", ")} stand for their names. List all the possible finishing orders.`), ...rows(), answerLine(count, "", "Number of orders =")]);
    }
    if (v.kind === "captain") {
      const ps = v.people.map((i) => NAMES[i]);
      const [a, b] = [ps[0][1], ps[1][1]];
      return card([text(`Pick a captain and a vice-captain from ${join2(ps.map((p) => `${p[0]} (${p[1]})`)).replace(" or ", " and ")}. ${a}${b} means ${a} is captain and ${b} is vice-captain. List all the choices.`), ...rows(), answerLine(count, "", "Number of choices =")]);
    }
    if (v.kind === "start") {
      const xs = v.letters;
      return card([text(`Four cards, ${xs.slice(0, 3).join(", ")} and ${xs[3]}, are put in a row. List all the orders that start with ${xs[0]}.`), cardsRow(xs), ...rows()]);
    }
    const ds = v.digits.map(String);
    const ask = v.kind === "digits3" ? "Use each card once to make a three-digit number. List all the numbers you can make." : "Use two of the cards to make a two-digit number. List all the numbers you can make.";
    return card([text(`Here are three digit cards. ${ask}`), cardsRow(ds), ...rows()]);
  },
};
