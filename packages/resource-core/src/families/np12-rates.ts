/**
 * Question families for NP12.01, NP12.02, NP12.03 and NP12.09 (Year 8 "Compound measures", engine-first, 14 Dec 2026).
 * docs/content/QUESTION-ENGINE.md
 *
 * School method (Hanley scheme, METHODS.md): a ratio table with two columns headed with the units (printed upright,
 * never as italic letters), the time (or amount) scaled to 1 unit first, the multiplier or divisor beside the curved
 * arrow. Never a formula triangle. Year 8 numbers are friendly without a calculator: whole-number or simple
 * multipliers, answers whole or one decimal place, plain words. Ratio tables come from the ratio-table Diagram Tool
 * exactly as the NP17 families draw them (./np17-review-helpers.ts).
 *
 * - np12.01-multiplier: 1 Whole-number multiplier · 2 Through 1 · 3 Decimal multiplier (review of NP5.05, NP5.06).
 * - np12.02-rate-meaning: 1 Name the unit · 2 What the rate means · 3 Fill the ratio table.
 * - np12.03-speed-minutes: 1 Metres per second · 2 Half and quarter hours · 3 Other minutes (two steps).
 * - np12.09-compare-speeds: 1 Same units · 2 Different units · 3 Who arrives first.
 *
 * Template options, as the A4 families (./a4-helpers.ts): `help` "full" (the default: the table with the numbers the
 * question gives, the answers and steps blank), "frame" (only the headings: the pupil writes every number and step),
 * "none" (blank paper of the table's size; the whole table prints on the answers copy only); `form` "card" or "part"
 * (only the facts, under a booklet instruction: the answer line still names what is asked). Level 3 of
 * np12.02-rate-meaning is a table to fill: its times print with full and frame help; with none, an answer line for
 * each time and blank paper of the table's size. The values, key and answer of a seed never
 * change with any option. No starter form: ratio tables do not fit an A5 starter slot.
 *
 * Every answer is worked out two ways: along the ratio table as the card draws it (exact fractions), and a second
 * route (BigInt cross-multiplication, counting up, or the time for the whole distance).
 */
import type { Card } from "../schema";
import type { Features, FamilyLevel, QuestionFamily } from "../engine/family";
import { compare, div, frac, mul, type Fraction } from "../engine/fraction";
import { checkA4Template, formOf, helpOf, type Help } from "./a4-helpers";
import { answerLine, card, working } from "./gm8-helpers";
import { cell, dec, fadeCard, h, isShort, keep, money, t, table } from "./np17-review-helpers";
import { INGREDIENTS } from "./np17-review-proportion";

type Item = Card["items"][number];
const F = (n: number, d = 1) => frac(n, d);
const ONE = F(1);
const levelsOf = (xs: [string, string][]): FamilyLevel[] => xs.map(([name, adds], i) => ({ level: i + 1, name, adds }));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** A non-inline answer line (help that asks for a step's result). */
const line = (prefix: string, answer: string, suffix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;
/** A lettered part: (a), (b) on a card, (i), (ii) when the card is itself a booklet part. */
const part = (label: string, items: Item[]): Item => ({ type: "part", text: keep(label), items }) as unknown as Item;

/** A unit-headed ratio table faded to the help asked for. */
function ratio(help: Help, columns: readonly string[], rows: readonly string[][], steps: readonly string[]): Item {
  return fadeCard(card([table(columns, rows, steps)]), help === "frame" ? "headings" : help).items[0];
}
/** The question text: the facts and the instruction, or only the facts in part form. */
const ask = (facts: string, instruction: string, template?: Card): Item => (formOf(template) === "part" ? t(facts) : t(`${facts} ${instruction}`));
/** "× 3" or "÷ 3" from a whole-number factor. */
const times = (k: number) => `× ${k}`;
const divide = (k: number) => `÷ ${k}`;
/** A whole number or a short decimal read back exactly from its printed text ("2.5", "1 200"). */
export function readBack(s: string): Fraction {
  const [w, d = ""] = s.replace(/[^\d.]/g, "").split(".");
  return F(Number(w + d), 10 ** d.length);
}
/** a × b ÷ c exactly with BigInt, as a fraction (the second route: no row with 1, no multiplier). */
function crossMultiply(a: Fraction, b: number, c: number): Fraction {
  // a = n/d: (n × b) / (d × c), reduced by frac.
  const num = BigInt(a.n) * BigInt(b), den = BigInt(a.d) * BigInt(c);
  const g = (x: bigint, y: bigint): bigint => (y === 0n ? x : g(y, x % y));
  const k = g(num < 0n ? -num : num, den);
  return F(Number(num / k), Number(den / k));
}
/** True when x is a whole number of tenths. */
const tenths = (f: Fraction) => isShort(f, 1);

// Names and pronouns.
const PEOPLE = [["Mia", "she"], ["Ali", "he"], ["Beth", "she"], ["Kai", "he"], ["Noor", "she"], ["Sam", "he"], ["Ella", "she"], ["Omar", "he"], ["Jess", "she"], ["Ben", "he"]] as const;
const poss = (p: string) => (p === "she" ? "her" : p === "he" ? "his" : "its");

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.01-multiplier                                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

// [plural, table heading, price range for one in pence, most bought]
export const ITEMS = [
  ["pens", "Pens", 30, 150, 24], ["notebooks", "Notebooks", 100, 350, 20], ["cinema tickets", "Tickets", 500, 1200, 10],
  ["cans of drink", "Cans", 45, 120, 24], ["bread rolls", "Rolls", 20, 60, 24], ["bus tickets", "Tickets", 150, 400, 20],
  ["apples", "Apples", 20, 50, 24], ["packs of stickers", "Packs", 80, 250, 20],
] as const;
// [verb, base verb, km/h range, most hours]: steady speeds a person keeps up for that long.
export const TRAVELLERS = [["walks", "walk", 3, 6, 6], ["cycles", "cycle", 12, 20, 5], ["drives", "drive", 40, 80, 5]] as const;
const CONTEXTS = ["cost", "pay", "recipe", "travel"] as const;
type Context = (typeof CONTEXTS)[number];
// Level 3 leaves travel out: distance in a time is a speed, and speed goes through 1 hour (the school method).
const CONTEXTS_3 = CONTEXTS.filter((c) => c !== "travel");
// Level 2 divides to 1 by short division: a single-digit divisor, or 10 or 12.
const DIVISORS_2 = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12] as const;
// Level 2: the most a half for 1 (12.5 g) is multiplied by.
const HALF_MOST_2 = 6;
// Decimal multipliers a Year 8 pupil finds by dividing (8 to 12 is × 1.5; 10 to 4 is × 0.4).
const DECIMAL_M: readonly [number, number][] = [[3, 2], [5, 2], [7, 2], [6, 5], [7, 5], [8, 5], [2, 5], [3, 5], [4, 5], [3, 4], [5, 4], [3, 10], [7, 10]];

export type MultiplierValues = {
  level: number;
  ctx: Context;
  /** The item, ingredient or traveller. */
  thing: number;
  who: number;
  /** The amount for 1 (one item, one hour, one person), in tenths of pence, of g or ml, or of km. */
  u: number;
  /** The amount given (items, hours, people) and the amount asked about. */
  a: number;
  b: number;
};
const perOne = (v: MultiplierValues) => F(v.u, 10);
const givenOf = (v: MultiplierValues) => mul(perOne(v), F(v.a));
const askedOf = (v: MultiplierValues) => mul(perOne(v), F(v.b));
const mostOf = (v: { ctx: Context; thing: number }) => (v.ctx === "cost" ? ITEMS[v.thing][4] : v.ctx === "pay" ? 40 : v.ctx === "recipe" ? 24 : TRAVELLERS[v.thing][4]);
const isMoney = (ctx: Context) => ctx === "cost" || ctx === "pay";
/** £ cells when every amount the table holds is whole pounds; pence otherwise (np17.05). */
const inPence = (v: MultiplierValues) => isMoney(v.ctx) && [givenOf(v), askedOf(v), ...(v.level === 2 ? [perOne(v)] : [])].some((p) => mul(p, F(1, 100)).d !== 1);
const multiplierOf = (v: MultiplierValues) => F(v.b, v.a);
/** An amount as its table cell prints it (pence or £ for money). */
const cellOf = (v: MultiplierValues, f: Fraction) => (isMoney(v.ctx) ? cell(inPence(v) ? f : mul(f, F(1, 100))) : cell(f));

function multiplierAnswer(v: MultiplierValues, y: Fraction): string {
  if (y.d !== 1 && isMoney(v.ctx)) return "not whole pence";
  if (isMoney(v.ctx)) return money(y.n, v.ctx === "cost");
  if (v.ctx === "recipe") return `${dec(y)} ${INGREDIENTS[v.thing][1]}`;
  return `${dec(y)} km`;
}

export const np1201Multiplier: QuestionFamily<MultiplierValues> = {
  id: "np12.01-multiplier",
  version: 1,
  objective: "NP12.01",
  title: "Ratio tables: find the multiplier",
  levels: levelsOf([
    ["Whole-number multiplier", "Two rows of a ratio table (a cost, pay, a recipe or a distance): one row is a whole number times the other, so find the multiplier and the missing value."],
    ["Through 1", "No whole-number multiplier between the rows (6 to 10): scale to 1 first by short division (÷ 2 to ÷ 9, ÷ 10 or ÷ 12), then up to the amount asked."],
    ["Decimal multiplier", "One multiplier that is not whole (8 to 12 is × 1.5; 10 to 4 is × 0.4), found by dividing: a cost, pay or a recipe."],
  ]),

  draw(r, level) {
    const ctx = r.pick(level === 3 ? CONTEXTS_3 : CONTEXTS);
    const thing = ctx === "cost" ? r.int(0, ITEMS.length - 1) : ctx === "recipe" ? r.int(0, INGREDIENTS.length - 1) : ctx === "travel" ? r.int(0, TRAVELLERS.length - 1) : 0;
    const most = mostOf({ ctx, thing });
    let u: number;
    if (ctx === "cost") { const [, , lo, hi] = ITEMS[thing]; u = 50 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)); }
    else if (ctx === "pay") u = 500 * r.int(18, 30); // £9 to £15 an hour, in 50p steps
    else if (ctx === "recipe") { const [, , lo, hi] = INGREDIENTS[thing]; u = 5 * r.int(lo * 2, hi * 2); }
    else { const [, , lo, hi] = TRAVELLERS[thing]; u = 10 * r.int(lo, hi); }
    let a: number, b: number;
    if (level === 1) {
      const s = r.int(2, Math.max(2, Math.floor(most / 2))), k = r.int(2, 10);
      [a, b] = r.chance(0.5) ? [s, s * k] : [s * k, s];
    } else if (level === 2) {
      a = r.pick(DIVISORS_2.filter((x) => x <= most));
      // A half (12.5 g for 1 person) only with a small multiplier, so the answer stays whole or .5.
      b = ctx === "recipe" && u % 10 !== 0 ? r.int(2, Math.min(most, HALF_MOST_2)) : r.int(2, most);
    } else {
      const [p, q] = r.pick(DECIMAL_M);
      const j = r.int(1, Math.max(1, Math.floor(most / Math.max(p, q))));
      [a, b] = [q * j, p * j];
    }
    return { level, ctx, thing, who: r.int(0, PEOPLE.length - 1), u, a, b };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const most = mostOf(v);
    if (v.a < 2 || v.b < 2 || v.a > most || v.b > most) out.push("Both amounts are 2 or more and believable for the context.");
    if (v.a === v.b) out.push("The two amounts differ.");
    if (v.ctx === "cost") { const [, , lo, hi] = ITEMS[v.thing]; if (v.u < lo * 10 || v.u > hi * 10) out.push("The price of one item is believable."); }
    if (v.ctx === "pay" && (v.u < 9000 || v.u > 15000)) out.push("Pay is £9 to £15 an hour.");
    if (v.ctx === "recipe") { const [, , lo, hi] = INGREDIENTS[v.thing]; if (v.u < lo * 10 || v.u > hi * 10) out.push("The amount for one person is believable for the ingredient."); }
    if (v.ctx === "travel") { const [, , lo, hi] = TRAVELLERS[v.thing]; if (v.u < lo * 10 || v.u > hi * 10 || v.u % 10) out.push("The speed is a whole number of km/h, believable for the traveller."); }
    const x = givenOf(v), y = askedOf(v), m = multiplierOf(v);
    if (x.d !== 1) out.push("The amount given is a whole number.");
    if (!tenths(y)) out.push("The answer has at most 1 decimal place.");
    if (isMoney(v.ctx) && y.d !== 1) out.push("Money is whole pence.");
    if (level === 1 && !(m.d === 1 || m.n === 1)) out.push("Level 1: one row is a whole number times the other.");
    // The amount for 1 is never 1 (3 packs cost £3): the step through 1 would do nothing.
    { const one = perOne(v); if ((one.d === 1 && one.n === 1) || (isMoney(v.ctx) && one.d === 1 && one.n === 100)) out.push("The amount for 1 is not 1 (1p, £1, 1 g, 1 km)."); }
    if (level === 2) {
      if (m.d === 1 || m.n === 1) out.push("Level 2: no whole-number multiplier between the rows.");
      if (!(DIVISORS_2 as readonly number[]).includes(v.a)) out.push("Level 2: the division to 1 is short division (÷ 2 to ÷ 9, ÷ 10 or ÷ 12).");
      if (cellOf(v, x).replace(/\D/g, "").length > 4) out.push("Level 2: the amount divided has at most 4 digits.");
      if (isShort(m, 2)) out.push("Level 2: the multiplier is not a short decimal, so the table goes through 1.");
      // Year 8 without a calculator: the amount for 1 is whole, or a half times a small number (no 45.5 × 11).
      const one = perOne(v);
      if (!(one.d === 1 || (one.d === 2 && v.b <= HALF_MOST_2))) out.push(`Level 2: the amount for 1 is whole, or ends in .5 with at most × ${HALF_MOST_2}.`);
    }
    if (level === 3) {
      if (v.ctx === "travel") out.push("Level 3: no travel (a speed goes through 1 hour).");
      if (m.d === 1 || m.n === 1) out.push("Level 3: the multiplier is not whole and not a simple divide.");
      if (!DECIMAL_M.some(([p, q]) => p * m.d === q * m.n)) out.push("Level 3: a decimal multiplier found by dividing (1.5, 0.4, 1.25 ...).");
      // Friendly without a calculator: the amount in the table divides by the multiplier's denominator (1.5 = 3/2, so
      // an even amount), so × 1.5 is half of it three times and the answer is whole.
      const xc = inPence(v) || !isMoney(v.ctx) ? x : mul(x, F(1, 100));
      if (div(xc, F(m.d)).d !== 1) out.push("Level 3: the amount given divides exactly by the multiplier's denominator.");
    }
    if (inPence(v) && Math.max(y.n, x.n) >= 100_000) out.push("Pence cells fit the table.");
    if (!isMoney(v.ctx) && Math.max(y.n / y.d, x.n) >= 10_000) out.push("Table cells fit.");
    return out;
  },

  // Along the ratio table as the card draws it.
  answer(v) {
    const x = givenOf(v), m = multiplierOf(v);
    if (v.level === 1) return multiplierAnswer(v, m.d === 1 ? mul(x, F(m.n)) : div(x, F(m.d)));
    if (v.level === 2) return multiplierAnswer(v, mul(div(x, F(v.a)), F(v.b)));
    // Level 3: the multiplier as printed (b ÷ a as a decimal), read back digit by digit.
    return multiplierAnswer(v, mul(x, readBack(dec(m))));
  },

  // A second way: x × b ÷ a with BigInt, no row with 1 and no multiplier.
  check: (v) => multiplierAnswer(v, crossMultiply(givenOf(v), v.b, v.a)),

  key: (v) => `${v.level}|${v.ctx}|${v.thing}|${v.u}|${v.a}|${v.b}`,
  features: (v): Features => ({
    context: v.ctx,
    way: v.b > v.a ? "up" : "down",
    multiplier: v.level === 1 ? (v.b > v.a ? v.b / v.a : v.a / v.b) : v.level === 3 ? dec(multiplierOf(v)) : "through 1",
  }),

  card(v, template) {
    const help = helpOf(template);
    const x = givenOf(v), y = askedOf(v), m = multiplierOf(v);
    const [name, she] = PEOPLE[v.who];
    const pence = inPence(v);
    const c = (f: Fraction) => cellOf(v, f);
    let facts: string, instruction: string, heads: [string, string], ans: Item;
    if (v.ctx === "cost") {
      const [plural, heading] = ITEMS[v.thing];
      facts = `${v.a} ${plural} cost ${money(x.n, true)}.`;
      instruction = `Work out the cost of ${v.b} ${plural}.`;
      heads = [heading, pence ? "Pence" : "£"];
    } else if (v.ctx === "pay") {
      facts = `${name} is paid ${money(x.n)} for ${v.a} hours of work. ${cap(she)} is paid the same amount for each hour.`;
      instruction = `Work out how much ${she} is paid for ${v.b} hours.`;
      heads = ["Hours", pence ? "Pence" : "£"];
    } else if (v.ctx === "recipe") {
      const [ing, unit] = INGREDIENTS[v.thing];
      facts = `A recipe for ${v.a} people uses ${dec(x)} ${unit} of ${ing}.`;
      instruction = `Work out how many ${unit === "ml" ? "millilitres" : "grams"} of ${ing} are needed for ${v.b} people.`;
      heads = ["People", unit];
    } else {
      const [verbs] = TRAVELLERS[v.thing];
      facts = `${name} ${verbs} ${dec(x)} km in ${v.a} hours at a steady speed.`;
      instruction = `Work out how far ${she} ${verbs} in ${v.b} hours.`;
      heads = ["Hours", "km"];
    }
    if (isMoney(v.ctx)) ans = y.n < 100 && v.ctx === "cost" ? answerLine(String(y.n), "p", "") : answerLine(money(y.n).slice(1), "", "£");
    else ans = answerLine(dec(y), v.ctx === "recipe" ? ` ${INGREDIENTS[v.thing][1]}` : " km", "");
    let tbl: Item;
    const extra: Item[] = [];
    if (v.level === 1) tbl = ratio(help, heads, [[String(v.a), c(x)], [String(v.b), h(c(y))]], [h(m.d === 1 ? times(m.n) : divide(m.d))]);
    else if (v.level === 2) tbl = ratio(help, heads, [[String(v.a), c(x)], ["1", h(c(perOne(v)))], [String(v.b), h(c(y))]], [h(divide(v.a)), h(times(v.b))]);
    else {
      tbl = ratio(help, heads, [[String(v.a), c(x)], [String(v.b), h(c(y))]], [h(`× ${dec(m)}`)]);
      if (help === "full") extra.push(line(`Multiplier: ${v.b} ÷ ${v.a} =`, dec(m)));
    }
    return card([ask(facts, instruction, template), ...extra, working(8), tbl, ans]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.02-rate-meaning                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

// [mover, verb, base verb, unit: "kmh" | "ms", speed range, most hours (kmh) or seconds (ms)]
export const RATE_MOVERS = [
  ["A car", "travels", "travel", "kmh", 30, 90, 5], ["A train", "travels", "travel", "kmh", 60, 160, 5], ["A coach", "travels", "travel", "kmh", 40, 80, 6],
  ["A cyclist", "rides", "ride", "kmh", 12, 24, 5], ["A walker", "walks", "walk", "kmh", 3, 6, 6], ["A ferry", "sails", "sail", "kmh", 20, 40, 6],
  ["A runner", "runs", "run", "ms", 3, 6, 60], ["A cyclist", "rides", "ride", "ms", 5, 10, 60], ["A car", "travels", "travel", "ms", 12, 30, 60],
  ["A lift", "moves", "move", "ms", 2, 4, 30],
] as const;
// Level 2 times to fill: hours (always half an hour among them) or seconds.
const TIMES_H: readonly Fraction[] = [F(1, 2), F(3, 2), F(2), F(5, 2), F(3), F(4), F(5), F(6)];
const TIMES_S: readonly Fraction[] = [F(2), F(3), F(4), F(5), F(6), F(10), F(20), F(30)];
// [quantity, the things it can be about, first amount and its unit, second amount and its unit, the unit]
export const UNIT_NAMES = [
  ["speed", ["a runner", "a lift", "a sprinter", "a swimmer", "a horse", "a skateboarder"], "a distance in metres", "a time in seconds", "m/s"],
  ["speed", ["a train", "a car", "a coach", "a plane", "a ferry", "a lorry"], "a distance in kilometres", "a time in hours", "km/h"],
  ["speed", ["a walker", "a tortoise", "a hiker", "an escalator", "a rowing boat", "a toddler"], "a distance in metres", "a time in minutes", "m/min"],
  ["speed", ["a snail", "a toy car", "a beetle", "a wind-up toy", "a caterpillar", "a robot toy"], "a distance in centimetres", "a time in seconds", "cm/s"],
  ["speed", ["a rocket", "a satellite", "a meteor"], "a distance in kilometres", "a time in seconds", "km/s"],
  ["density", ["a metal block", "a stone", "a gold ring", "a glass marble", "a wooden cube", "a plastic toy"], "a mass in grams", "a volume in cubic centimetres", "g/cm³"],
  ["density", ["a concrete post", "a steel beam", "a block of ice", "a tank of water", "a pile of sand", "a wooden plank"], "a mass in kilograms", "a volume in cubic metres", "kg/m³"],
  ["pressure", ["a box on the floor", "a brick on a table", "a shoe on the ground", "a book on a shelf", "a jar on a table", "a laptop on a desk"], "a force in newtons (N)", "an area in square centimetres", "N/cm²"],
  ["pressure", ["a crate on the ground", "a wardrobe on the floor", "a car on the road", "a piano on the floor", "a fridge on the floor", "a tent on the grass"], "a force in newtons (N)", "an area in square metres", "N/m²"],
  ["price", ["cheese", "apples", "potatoes", "bananas", "carrots", "grapes"], "a cost in pounds (£)", "a mass in kilograms (kg)", "£/kg"],
  ["price", ["sweets", "tea", "spices", "coffee beans"], "a cost in pence (p)", "a mass in grams (g)", "p/g"],
  ["flow rate", ["a tap", "a hose", "a shower", "a pump", "a fountain"], "a volume in litres", "a time in minutes", "l/min"],
] as const;
const MODES_02 = ["unit", "meaning", "fill"] as const;

export type RateValues = {
  mode: (typeof MODES_02)[number];
  /** RATE_MOVERS (meaning, fill) or UNIT_NAMES (unit). */
  who: number;
  /** The rate: km or m in 1 hour or second (meaning, fill); the thing named (unit: an index of its things). */
  r: number;
  /** meaning: the hours or seconds; fill: the times in table order, as [n, d]; unit: 0 or 1 for the order of the amounts. */
  k: number;
  times: [number, number][];
};
const isKmh = (who: number) => RATE_MOVERS[who][3] === "kmh";
const timeText = (f: Fraction, kmh: boolean) => {
  if (!kmh) return `${dec(f)} seconds`;
  if (f.n === 1 && f.d === 2) return "half an hour";
  return `${dec(f)} hours`;
};
/**
 * An order of the times from the 1 row in which every step is × or ÷ a whole number other than 1, with the smallest
 * steps (1, 0.5, 2, 4 rather than 1, 2, 4, 0.5), or null.
 */
export function chainOf(ts: readonly Fraction[]): Fraction[] | null {
  const perms = (xs: readonly Fraction[]): Fraction[][] => (xs.length <= 1 ? [xs.slice()] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  const size = (from: Fraction, to: Fraction) => { const m = div(to, from); return m.d === 1 && m.n > 1 ? m.n : m.n === 1 && m.d > 1 ? m.d : Infinity; };
  let best: Fraction[] | null = null, bestCost = Infinity;
  for (const p of perms(ts)) {
    const cost = [ONE, ...p].reduce((sum, x, i, all) => (i === 0 ? 0 : sum + size(all[i - 1], x)), 0);
    if (cost < bestCost) { best = p; bestCost = cost; }
  }
  return best;
}
const stepText = (from: Fraction, to: Fraction) => { const m = div(to, from); return m.d === 1 ? times(m.n) : divide(m.d); };

export const np1202RateMeaning: QuestionFamily<RateValues> = {
  id: "np12.02-rate-meaning",
  version: 1,
  objective: "NP12.02",
  title: "What a rate means",
  levels: levelsOf([
    ["Name the unit", "From the two units (a distance in metres, a time in seconds) write the compound unit: m/s, km/h, g/cm³, N/m², £/kg."],
    ["What the rate means", "Write what the rate means (48 km/h means 48 km in 1 hour), put it in the 1 row of the ratio table, then scale to a few whole hours (or seconds for m/s)."],
    ["Fill the ratio table", "The rate gives the 1 row; fill several rows of one table, such as 2 hours, 5 hours and half an hour."],
  ]),

  draw(r, level) {
    const mode = MODES_02[level - 1];
    if (mode === "unit") {
      const who = r.int(0, UNIT_NAMES.length - 1), thing = r.int(0, UNIT_NAMES[who][1].length - 1), k = r.int(0, 1);
      // Pressure names the force first, in the order of its unit (N/m²): never swapped.
      return { mode, who, r: thing, k: UNIT_NAMES[who][0] === "pressure" ? 0 : k, times: [] };
    }
    const who = r.int(0, RATE_MOVERS.length - 1);
    const [, , , , lo, hi, most] = RATE_MOVERS[who];
    const rate = r.int(lo, hi);
    if (mode === "meaning") return { mode, who, r: rate, k: isKmh(who) ? r.int(2, most) : r.int(2, 10), times: [] };
    const pool = isKmh(who) ? TIMES_H.filter((x) => compare(x, F(most)) <= 0) : TIMES_S.filter((x) => compare(x, F(most)) <= 0);
    const picked = r.shuffle(pool).slice(0, 3);
    if (isKmh(who) && !picked.some((x) => x.n === 1 && x.d === 2)) picked[0] = F(1, 2);
    const chain = chainOf(picked);
    if (!chain) return null;
    return { mode, who, r: rate, k: 0, times: chain.map((x) => [x.n, x.d]) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== MODES_02[level - 1]) out.push("The question type belongs to another level.");
    if (v.mode === "unit") {
      if (v.who < 0 || v.who >= UNIT_NAMES.length || v.r < 0 || v.r >= UNIT_NAMES[v.who][1].length || v.k < 0 || v.k > 1) out.push("A unit and a thing from the list.");
      else if (v.k && UNIT_NAMES[v.who][0] === "pressure") out.push("Pressure names the force first, as its unit does.");
      return out;
    }
    const [, , , , lo, hi, most] = RATE_MOVERS[v.who];
    if (v.r < lo || v.r > hi) out.push("The speed is believable for the mover.");
    if (v.mode === "meaning") {
      if (v.k < 2 || v.k > (isKmh(v.who) ? most : 10)) out.push("A few whole hours (or seconds), not 1.");
      return out;
    }
    const ts = v.times.map(([n, d]) => F(n, d));
    if (ts.length !== 3) out.push("Three rows to fill.");
    if (new Set(ts.map((x) => `${x.n}/${x.d}`)).size !== ts.length || ts.some((x) => x.n === x.d)) out.push("The times differ and none is 1.");
    if (isKmh(v.who) && !ts.some((x) => x.n === 1 && x.d === 2)) out.push("One time is half an hour.");
    if (ts.some((x) => compare(x, F(most)) > 0)) out.push("The times are believable for the mover.");
    if (ts.some((x) => !tenths(mul(x, F(v.r))))) out.push("Every distance has at most 1 decimal place.");
    if (ts.some((x, i) => { const from = i ? ts[i - 1] : ONE; const m = div(x, from); return !((m.d === 1 && m.n > 1) || (m.n === 1 && m.d > 1)); })) out.push("Each step is × or ÷ a whole number other than 1.");
    if (ts.some((x) => mul(x, F(v.r)).n / mul(x, F(v.r)).d >= 100_000)) out.push("Table cells fit.");
    return out;
  },

  // Along the ratio table: each row from the row above by its step.
  answer(v) {
    if (v.mode === "unit") return UNIT_NAMES[v.who][4];
    const unit = isKmh(v.who) ? "km" : "m";
    if (v.mode === "meaning") return `${v.r * v.k} ${unit}`;
    let prev = ONE, d = F(v.r);
    const out: string[] = [];
    for (const [n, dd] of v.times) { const x = F(n, dd); d = mul(d, div(x, prev)); prev = x; out.push(`${dec(d)} ${unit}`); }
    return out.join(", ");
  },

  // A second way: each distance straight from 1 hour (rate × time with BigInt), or by counting up k times; the unit
  // from its two parts joined by "/".
  check(v) {
    if (v.mode === "unit") {
      const [, , first, second] = UNIT_NAMES[v.who];
      const unitOf = (s: string) => {
        const m = s.match(/\(([^)]+)\)$/)?.[1] ?? s.split(" ").at(-1) ?? "";
        const base = ({ metres: "m", seconds: "s", kilometres: "km", hours: "h", minutes: "min", centimetres: "cm", grams: "g", kilograms: "kg", litres: "l", N: "N", "£": "£", kg: "kg", g: "g", p: "p" } as Record<string, string>)[m] ?? m;
        return base + (/\bcubic\b/.test(s) ? "³" : /\bsquare\b/.test(s) ? "²" : "");
      };
      return `${unitOf(first)}/${unitOf(second)}`;
    }
    const unit = isKmh(v.who) ? "km" : "m";
    if (v.mode === "meaning") { let d = 0; for (let i = 0; i < v.k; i++) d += v.r; return `${d} ${unit}`; }
    return v.times.map(([n, d]) => `${dec(crossMultiply(F(v.r), n, d))} ${unit}`).join(", ");
  },

  key: (v) => (v.mode === "unit" ? `unit|${v.who}|${v.r}|${v.k}` : `${v.mode}|${v.who}|${v.r}|${v.k}|${v.times.map((x) => x.join("/")).join(",")}`),
  features: (v): Features =>
    v.mode === "unit"
      ? { mode: v.mode, quantity: UNIT_NAMES[v.who][0], unit: UNIT_NAMES[v.who][4], order: v.k ? "swapped" : "as written" }
      : { mode: v.mode, unit: isKmh(v.who) ? "km/h" : "m/s", mover: RATE_MOVERS[v.who][0] },

  card(v, template) {
    const help = helpOf(template);
    if (v.mode === "unit") {
      const [quantity, things, first, second, unit] = UNIT_NAMES[v.who];
      const [p, q] = v.k ? [second, first] : [first, second];
      const facts = `The ${quantity} of ${(things as readonly string[])[v.r]} is worked out from ${p} and ${q}.`;
      const instruction = `Write down a unit for this ${quantity}.`;
      // Short enough for one line of a card column (no lone "1 hour." under it).
      const example = unit === "km/h" ? "m in 1 second gives m/s." : "km in 1 hour gives km/h.";
      return card([ask(facts, instruction, template), ...(help === "full" ? [t(`Example: ${example}`)] : []), working(8), answerLine(unit, "", "Unit:")]);
    }
    const [who, verbs] = RATE_MOVERS[v.who];
    const kmh = isKmh(v.who);
    const [tHead, dHead, unit, rateUnit] = kmh ? ["Hours", "km", "km", "km/h"] : ["Seconds", "Metres", "m", "m/s"];
    const facts = `${who} ${verbs} at ${v.r} ${rateUnit}.`;
    const the = who.replace(/^A /, "the ");
    if (v.mode === "meaning") {
      const d = v.r * v.k;
      const instruction = `Work out how far ${the} ${verbs} in ${timeText(F(v.k), kmh)}.`;
      // What the rate means is the pupil's: the sentence and the 1 row's distance are blanks in every help.
      const meaning = {
        type: "answerLine", prefix: "", suffix: kmh ? "hour" : "second", answer: "", inline: false,
        blanks: [{ before: "", answer: String(v.r) }, { before: kmh ? "km in" : "metres in", answer: "1" }],
      } as unknown as Item;
      const work = [working(8), ratio(help, [tHead, dHead], [["1", h(String(v.r))], [String(v.k), h(String(d))]], [h(times(v.k))]), answerLine(String(d), ` ${unit}`, "Distance =")];
      // Two tasks, two parts: (a) the sentence, (b) the distance. In part form the booklet gives the instruction.
      if (formOf(template) === "part") return card([t(facts), t(`${v.r} ${rateUnit} means`), meaning, ...work]);
      return card([t(facts), part("Complete the sentence.", [t(`${v.r} ${rateUnit} means`), meaning]), part(instruction, work)]);
    }
    // Fill the table: full help prints the times, the rate and the steps; frame the times only. With no help nothing is
    // laid out: an answer line for each time and blank paper of the table's size (the table prints on the answers copy).
    const ts = v.times.map(([n, d]) => F(n, d));
    const list = ts.map((x) => timeText(x, kmh));
    const times3 = `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
    const rows = [["1", help === "full" ? String(v.r) : h(String(v.r))], ...ts.map((x) => [cell(x), h(cell(mul(x, F(v.r))))])];
    const steps = ts.map((x, i) => (help === "full" ? stepText(i ? ts[i - 1] : ONE, x) : h(stepText(i ? ts[i - 1] : ONE, x))));
    if (help === "none") {
      // One part a time, so each one-number answer is a lone short line (adjacent inline lines would share full rows).
      const lines = ts.map((x, i) => part(`${cap(list[i])}:`, [answerLine(dec(mul(x, F(v.r))), ` ${unit}`)]));
      return card([ask(facts, `Work out how far ${the} ${verbs} in ${times3}.`, template), working(8), ratio(help, [tHead, dHead], rows, steps), ...lines]);
    }
    return card([ask(facts, `Complete the ratio table to show how far ${the} ${verbs} in ${times3}.`, template), working(8), table([tHead, dHead], rows, steps)]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.03-speed-minutes                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// [mover, verb, pronoun, km/h range, speed step in tenths of km/h]: walkers, runners, cyclists, buses and ferries go in
// 0.1 km/h steps, so a sheet of walks rarely repeats.
export const MINUTE_MOVERS = [
  ["Mia", "walks", "she", 3, 6.5, 1], ["Sam", "runs", "he", 8, 14, 1], ["Jess", "cycles", "she", 12, 24, 1], ["Ali", "drives", "he", 30, 90, 10],
  ["A train", "travels", "it", 60, 160, 10], ["A bus", "travels", "it", 20, 50, 1], ["A ferry", "sails", "it", 20, 40, 1],
] as const;
// [mover, verb, pronoun, m/s range as tenths, most seconds]
export const SECOND_MOVERS = [
  ["A runner", "runs", "its", 30, 60, 30], ["A cyclist", "rides", "its", 50, 100, 30], ["A car", "travels", "its", 100, 300, 20], ["A swimmer", "swims", "its", 5, 20, 60],
  ["A horse", "gallops", "its", 100, 180, 20], ["A lift", "moves", "its", 15, 40, 20], ["A train", "travels", "its", 200, 500, 20], ["A boat", "sails", "its", 30, 120, 30],
] as const;
// Level 2: half and quarter hours (one step to 60). Level 3: two steps, through a time that divides 60
// (40 minutes ÷ 2 to 20, then × 3; 45 ÷ 3 to 15, then × 4; 50 ÷ 5 to 10, then × 6; 24, 36 and 48 through 12).
const L2_MIN = [30, 15] as const;
// Level 1: seconds a pupil divides by without a calculator.
const L1_SEC = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60] as const;
const L3_MIN = [40, 45, 50, 24, 36, 48] as const;

export type MinutesValues = { level: number; who: number; /** m/s × 10 (level 1) or km/h × 10 (levels 2, 3) */ s: number; /** seconds or minutes */ m: number };
const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
const speedOf = (v: MinutesValues) => F(v.s, 10);
const distanceOf = (v: MinutesValues) => (v.level === 1 ? mul(speedOf(v), F(v.m)) : mul(speedOf(v), F(v.m, 60)));
/** The ratio table route from the time given to 1 second (or 60 minutes): [time, distance] rows and steps. */
function minutesRoute(v: MinutesValues): { rows: [Fraction, Fraction][]; steps: string[] } {
  const d = distanceOf(v);
  if (v.level === 1) return { rows: [[F(v.m), d], [ONE, speedOf(v)]], steps: [divide(v.m)] };
  if (60 % v.m === 0) return { rows: [[F(v.m), d], [F(60), speedOf(v)]], steps: [times(60 / v.m)] };
  const via = gcd(v.m, 60), k = v.m / via;
  return { rows: [[F(v.m), d], [F(via), div(d, F(k))], [F(60), speedOf(v)]], steps: [divide(k), times(60 / via)] };
}
/** Levels 2 and 3: every cell has at most 1 decimal place and the distance is at least half a km. */
const minutesFriendly = (v: MinutesValues) => compare(distanceOf(v), F(1, 2)) >= 0 && minutesRoute(v).rows.every(([, x]) => tenths(x));

export const np1203SpeedMinutes: QuestionFamily<MinutesValues> = {
  id: "np12.03-speed-minutes",
  version: 1,
  objective: "NP12.03",
  title: "Speed from minutes or seconds",
  levels: levelsOf([
    ["Metres per second", "Metres in some seconds (2 to 10, 12, 15, 20 ... 60): one division to 1 second for m/s."],
    ["Half and quarter hours", "A distance in 30 or 15 minutes: scale the time to 60 minutes for km/h."],
    ["Other minutes", "40, 45, 50, 24, 36 or 48 minutes: two steps, such as 40 minutes ÷ 2 to 20 minutes, then × 3 to 60."],
  ]),

  draw(r, level) {
    if (level === 1) {
      const who = r.int(0, SECOND_MOVERS.length - 1);
      const [, , , lo, hi, most] = SECOND_MOVERS[who];
      const choices: number[] = [];
      for (let x = lo; x <= hi; x += 5) choices.push(x);
      return { level, who, s: r.pick(choices.filter((x) => x !== 10)), m: r.pick(L1_SEC.filter((x) => x <= most)) };
    }
    const who = r.int(0, MINUTE_MOVERS.length - 1);
    const [, , , lo, hi, step] = MINUTE_MOVERS[who];
    // Every friendly (speed, minutes) pair for the mover, picked evenly, so no time or speed comes up far more often.
    const choices: [number, number][] = [];
    for (const m of level === 2 ? L2_MIN : L3_MIN) for (let x = lo * 10; x <= hi * 10; x += step) if (minutesFriendly({ level, who, s: x, m })) choices.push([x, m]);
    if (!choices.length) return null;
    const [s, m] = r.pick(choices);
    return { level, who, s, m };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const d = distanceOf(v);
    if (level === 1) {
      const [, , , lo, hi, most] = SECOND_MOVERS[v.who];
      if (v.s < lo || v.s > hi || v.s % 5) out.push("The speed is believable for the mover, whole or a half.");
      if (v.m > most || !(L1_SEC as readonly number[]).includes(v.m)) out.push("The time is believable and divides easily (2 to 10, 12, 15, 20, 25, 30, 40, 50 or 60 seconds).");
      if (v.s === 10) out.push("The speed is not 1 m/s (the division would do nothing).");
      if (d.d !== 1) out.push("The distance is a whole number of metres.");
      if (d.n >= 10_000) out.push("Table cells fit.");
      return out;
    }
    const [, , , lo, hi, step] = MINUTE_MOVERS[v.who];
    if (v.s < lo * 10 || v.s > hi * 10 || v.s % step) out.push("The speed is believable for the mover.");
    if (!(level === 2 ? (L2_MIN as readonly number[]) : (L3_MIN as readonly number[])).includes(v.m)) out.push("The minutes belong to this level.");
    if (level === 3 && minutesRoute(v).steps.length !== 2) out.push("Level 3: two steps to 60 minutes.");
    if (!tenths(d)) out.push("The distance has at most 1 decimal place.");
    if (minutesRoute(v).rows.some(([, x]) => !tenths(x))) out.push("Every table cell has at most 1 decimal place.");
    if (compare(d, F(1, 2)) < 0) out.push("The distance is at least half a km.");
    return out;
  },

  // Along the ratio table.
  answer(v) {
    const { rows } = minutesRoute(v);
    let d = rows[0][1];
    for (let i = 1; i < rows.length; i++) d = mul(d, div(rows[i][0], rows[i - 1][0]));
    return v.level === 1 ? `${dec(d)} m/s` : `${dec(d)} km/h`;
  },

  // A second way: distance ÷ seconds (or × 60 ÷ minutes) with BigInt, from the distance as printed.
  check(v) {
    const d = readBack(dec(distanceOf(v)));
    return v.level === 1 ? `${dec(crossMultiply(d, 1, v.m))} m/s` : `${dec(crossMultiply(d, 60, v.m))} km/h`;
  },

  key: (v) => `${v.level}|${v.s}|${v.m}`,
  features: (v): Features => ({ time: v.level === 1 ? (v.m < 10 ? "under 10 seconds" : v.m <= 20 ? "10 to 20 seconds" : "over 20 seconds") : v.m, mover: v.level === 1 ? SECOND_MOVERS[v.who][0] : MINUTE_MOVERS[v.who][1], whole: speedOf(v).d === 1 ? "whole" : "decimal" }),

  card(v, template) {
    const help = helpOf(template);
    const { rows, steps } = minutesRoute(v);
    const d = distanceOf(v);
    if (v.level === 1) {
      const [who, verbs] = SECOND_MOVERS[v.who];
      const facts = `${who} ${verbs} ${dec(d)} m in ${v.m} seconds.`;
      return card([
        ask(facts, `Work out the average speed of the ${who.slice(2)}. Give your answer in m/s.`, template),
        working(8),
        ratio(help, ["Seconds", "Metres"], rows.map(([a, b], i) => (i ? [cell(a), h(cell(b))] : [cell(a), cell(b)])), steps.map(h)),
        answerLine(dec(speedOf(v)), " m/s", "Average speed ="),
      ]);
    }
    const [who, verbs, she] = MINUTE_MOVERS[v.who];
    const facts = `${who} ${verbs} ${dec(d)} km in ${v.m} minutes.`;
    return card([
      ask(facts, `Work out ${poss(she)} average speed. Give your answer in km/h.`, template),
      working(8),
      ratio(help, ["Minutes", "km"], rows.map(([a, b], i) => (i ? [cell(a), h(cell(b))] : [cell(a), cell(b)])), steps.map(h)),
      answerLine(dec(speedOf(v)), " km/h", "Average speed ="),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.09-compare-speeds                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// [verb, base verb, km/h range, distance range for level 3 (km)]
export const COMPARE_KINDS = [["walks", "walk", 3, 6, 2, 8], ["runs", "run", 6, 12, 3, 10], ["cycles", "cycle", 10, 24, 5, 30], ["drives", "drive", 30, 90, 10, 60]] as const;
// Level 2: [verb, base verb, m/s choices, km/h range]: friendly m/s, multiples of 5 give whole km/h (5 m/s = 18 km/h,
// 10 = 36 ... 30 = 108) and 2, 4 and 8 give one decimal place (7.2, 14.4, 28.8).
export const MS_KINDS = [
  ["runs", "run", [2, 4, 5], 5, 22], ["cycles", "cycle", [4, 5, 8, 10], 10, 40], ["drives", "drive", [15, 20, 25, 30], 45, 120],
  ["rows", "row", [2, 4, 5], 5, 20], ["sails", "sail", [2, 4, 5, 8, 10], 5, 45], ["skates", "skate", [2, 4, 5, 8], 5, 35],
] as const;
/** Every m/s value level 2 uses. */
export const MS_VALUES = [...new Set(MS_KINDS.flatMap((k) => k[2] as readonly number[]))].sort((x, y) => x - y);
const MODES_09 = ["same", "units", "arrive"] as const;

export type CompareValues = {
  mode: (typeof MODES_09)[number];
  kind: number;
  /** The two people (PEOPLE), A first in the question. */
  a: number;
  b: number;
  /** same: speeds (km/h) and hours of A and B. units: A's speed in m/s, B's in km/h (ta 1 when A is given in km/h first). arrive: speeds (A slower, sets off first), the distance and the head start. */
  sa: number;
  sb: number;
  ta: number;
  tb: number;
  d: number;
};
/** Level 3: minutes A and B take (whole). */
const minutesFor = (km: number, kmh: number) => F(60 * km, kmh);
/** Level 3: the table route from 60 minutes to the distance, through a common factor when needed. */
function arriveRoute(s: number, d: number): { rows: [Fraction, Fraction][]; steps: string[] } | null {
  if (s === d) return null;
  const t = minutesFor(d, s);
  if (d % s === 0) return { rows: [[F(60), F(s)], [t, F(d)]], steps: [times(d / s)] };
  if (s % d === 0) return { rows: [[F(60), F(s)], [t, F(d)]], steps: [divide(s / d)] };
  const g = gcd(s, d), via = F(60 * g, s);
  if (via.d !== 1) return null;
  return { rows: [[F(60), F(s)], [via, F(g)], [t, F(d)]], steps: [divide(s / g), times(d / g)] };
}

export const np1209CompareSpeeds: QuestionFamily<CompareValues> = {
  id: "np12.09-compare-speeds",
  version: 1,
  objective: "NP12.09",
  title: "Compare speeds",
  levels: levelsOf([
    ["Same units", "Two people, each a distance and a time in hours: find both speeds in km/h, then say who is faster."],
    ["Different units", "One speed in m/s and one in km/h: change m/s to km/h with the ratio table (1 second to 3600 seconds, then metres to km)."],
    ["Who arrives first", "The same distance at two speeds, one setting off later: find each time in minutes, then compare the arrival times."],
  ]),

  draw(r, level) {
    const mode = MODES_09[level - 1];
    const a = r.int(0, PEOPLE.length - 1);
    let b = r.int(0, PEOPLE.length - 2);
    if (b >= a) b++;
    if (mode === "same") {
      const kind = r.int(0, COMPARE_KINDS.length - 1);
      const [, , lo, hi] = COMPARE_KINDS[kind];
      return { mode, kind, a, b, sa: r.int(lo, hi), sb: r.int(lo, hi), ta: r.int(2, 5), tb: r.int(2, 5), d: 0 };
    }
    if (mode === "units") {
      // The m/s value first, evenly, so none dominates; then a mover that goes at that speed.
      const m = r.pick(MS_VALUES);
      const kinds = MS_KINDS.map((k, i) => [k, i] as const).filter(([k]) => (k[2] as readonly number[]).includes(m));
      const [[, , , lo, hi], kind] = r.pick(kinds);
      const kmh = Math.round(m * 3.6) + r.pick([-1, 1]) * r.int(1, 12);
      if (kmh < lo || kmh > hi) return null;
      return { mode, kind, a, b, sa: m, sb: kmh, ta: r.int(0, 1), tb: 0, d: 0 };
    }
    const kind = r.int(0, COMPARE_KINDS.length - 1);
    const [, , lo, hi, dlo, dhi] = COMPARE_KINDS[kind];
    const s1 = r.int(lo, hi), s2 = r.int(lo, hi);
    return { mode, kind, a, b, sa: Math.min(s1, s2), sb: Math.max(s1, s2), ta: 5 * r.int(1, 4), tb: 0, d: r.int(dlo, dhi) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== MODES_09[level - 1]) out.push("The question type belongs to another level.");
    if (v.a === v.b) out.push("Two different people.");
    if (v.mode === "same") {
      const [, , lo, hi] = COMPARE_KINDS[v.kind];
      if ([v.sa, v.sb].some((s) => s < lo || s > hi)) out.push("The speeds are believable for the kind of mover.");
      if (v.sa === v.sb) out.push("The speeds differ.");
      if (v.ta === v.tb) out.push("The times differ.");
      if ([v.ta, v.tb].some((x) => x < 2 || x > 5)) out.push("Times of 2 to 5 hours.");
      if (COMPARE_KINDS[v.kind][0] === "runs" && Math.max(v.ta, v.tb) > 2) out.push("Runs last at most 2 hours.");
      // The faster one does not go further in less time: both speeds must be worked out.
      if ((v.sa * v.ta - v.sb * v.tb) * (v.ta - v.tb) <= 0) out.push("The one who goes further also takes longer, so both speeds are needed.");
      if (Math.abs(v.sa - v.sb) > Math.max(v.sa, v.sb) / 3) out.push("The speeds are close enough to need working out.");
      return out;
    }
    if (v.mode === "units") {
      const [, , ms, lo, hi] = MS_KINDS[v.kind];
      if (!(ms as readonly number[]).includes(v.sa)) out.push("A friendly m/s speed for the mover.");
      if (v.sb < lo || v.sb > hi || !Number.isInteger(v.sb)) out.push("The km/h speed is a whole number, believable for the mover.");
      if (v.sb * 10 === v.sa * 36) out.push("The speeds differ.");
      if (Math.abs(v.sb * 10 - v.sa * 36) < 5) out.push("The speeds differ by at least half a km/h.");
      if (Math.abs(v.sb * 10 - v.sa * 36) > 120) out.push("The speeds are close enough to need changing.");
      return out;
    }
    const [, , lo, hi, dlo, dhi] = COMPARE_KINDS[v.kind];
    if ([v.sa, v.sb].some((s) => s < lo || s > hi)) out.push("The speeds are believable for the kind of mover.");
    if (v.sa >= v.sb) out.push("The one who sets off first is slower.");
    if (v.d < dlo || v.d > dhi) out.push("The distance is believable.");
    const ta = minutesFor(v.d, v.sa), tb = minutesFor(v.d, v.sb);
    if (ta.d !== 1 || tb.d !== 1) out.push("Both times are whole numbers of minutes.");
    if (compare(ta, F(240)) > 0) out.push("At most 4 hours.");
    if (!arriveRoute(v.sa, v.d) || !arriveRoute(v.sb, v.d)) out.push("Each time has a ratio table route through whole numbers.");
    const gap = div(F(60 * v.d * (v.sb - v.sa)), F(v.sa * v.sb));
    if (gap.d === 1 && gap.n === v.ta) out.push("They do not arrive together.");
    if (v.ta < 5 || v.ta > 20 || v.ta % 5) out.push("The head start is 5, 10, 15 or 20 minutes.");
    if (gap.d === 1 && Math.abs(gap.n - v.ta) > 20) out.push("The head start matters: the gap in times is near it.");
    return out;
  },

  // The speeds (or times) along the ratio tables, then compared.
  answer(v) {
    const [nA, nB] = [PEOPLE[v.a][0], PEOPLE[v.b][0]];
    if (v.mode === "same") return compare(div(F(v.sa * v.ta), F(v.ta)), div(F(v.sb * v.tb), F(v.tb))) > 0 ? nA : nB;
    if (v.mode === "units") {
      const kmh = div(mul(mul(F(v.sa), F(60)), F(60)), F(1000));
      return compare(kmh, F(v.sb)) > 0 ? nA : nB;
    }
    const arriveA = minutesFor(v.d, v.sa), arriveB = F(minutesFor(v.d, v.sb).n + v.ta * minutesFor(v.d, v.sb).d, minutesFor(v.d, v.sb).d);
    return compare(arriveA, arriveB) < 0 ? nA : nB;
  },

  // A second way, whole numbers only: cross-multiply distances and times; the 3.6 rule (× 18 ÷ 5) for m/s; arrival
  // times in minutes after A sets off, cross-multiplied with BigInt.
  check(v) {
    const [nA, nB] = [PEOPLE[v.a][0], PEOPLE[v.b][0]];
    if (v.mode === "same") return (v.sa * v.ta) * v.tb > (v.sb * v.tb) * v.ta ? nA : nB;
    if (v.mode === "units") return v.sa * 18 > v.sb * 5 ? nA : nB;
    const A = BigInt(60 * v.d) * BigInt(v.sb), B = BigInt(v.ta) * BigInt(v.sa * v.sb) + BigInt(60 * v.d) * BigInt(v.sa);
    return A < B ? nA : nB;
  },

  key: (v) => `${v.mode}|${v.kind}|${v.sa}|${v.sb}|${v.ta}|${v.tb}|${v.d}`,
  features: (v): Features => {
    const first = np1209CompareSpeeds.answer(v) === PEOPLE[v.a][0] ? "first named" : "second named";
    if (v.mode === "arrive") return { mode: v.mode, kind: COMPARE_KINDS[v.kind][0], winner: first === "first named" ? "head start wins" : "faster wins" };
    return { mode: v.mode, kind: v.mode === "same" ? COMPARE_KINDS[v.kind][0] : MS_KINDS[v.kind][0], winner: first };
  },

  card(v, template) {
    const help = helpOf(template);
    const [nA] = PEOPLE[v.a], [nB] = PEOPLE[v.b];
    const answer = np1209CompareSpeeds.answer(v);
    if (v.mode === "same") {
      const [verbs] = COMPARE_KINDS[v.kind];
      const dA = v.sa * v.ta, dB = v.sb * v.tb;
      const facts = `${nA} ${verbs} ${dA} km in ${v.ta} hours. ${nB} ${verbs} ${dB} km in ${v.tb} hours.`;
      const tbl = (d: number, hrs: number, s: number) => ratio(help, ["Hours", "km"], [[String(hrs), String(d)], ["1", h(String(s))]], [h(divide(hrs))]);
      return card([
        ask(facts, "Who has the greater average speed? You must show your working.", template),
        t(`${nA}:`), tbl(dA, v.ta, v.sa), t(`${nB}:`), tbl(dB, v.tb, v.sb),
        answerLine(answer, "", "Greater speed:"),
      ]);
    }
    if (v.mode === "units") {
      const [verbs] = MS_KINDS[v.kind];
      const kmh = (v.sa * 36) / 10;
      const sentA = `${nA} ${verbs} at ${v.sa} m/s.`, sentB = `${nB} ${verbs} at ${v.sb} km/h.`;
      const facts = v.ta ? `${sentA} ${sentB}` : `${sentB} ${sentA}`;
      return card([
        ask(facts, "Who is faster? You must show your working.", template),
        working(8),
        ratio(help, ["Seconds", "Metres"], [["1", String(v.sa)], [h("60"), h(String(v.sa * 60))], [h("3600"), h(String(v.sa * 3600))]], [h(times(60)), h(times(60))]),
        line(`${v.sa} m/s =`, String(kmh), " km/h"),
        answerLine(answer, "", "Faster:"),
      ]);
    }
    const [verbs, verb] = COMPARE_KINDS[v.kind];
    const facts = `${nA} and ${nB} each ${verb} the same ${v.d} km. ${nA} sets off first and ${verbs} at ${v.sa} km/h. ${nB} sets off ${v.ta} minutes later and ${verbs} at ${v.sb} km/h.`;
    const tbl = (s: number) => {
      const route = arriveRoute(s, v.d);
      if (!route) throw new Error("No ratio table route.");
      return ratio(help, ["Minutes", "km"], route.rows.map(([m, d], i) => (i === 0 ? [cell(m), cell(d)] : i === route.rows.length - 1 ? [h(cell(m)), cell(d)] : [h(cell(m)), h(cell(d))])), route.steps.map(h));
    };
    // The key step has its own lines: each arrival time counted from when the first sets off (the later start added).
    const tA = minutesFor(v.d, v.sa).n, tB = minutesFor(v.d, v.sb).n;
    return card([
      ask(facts, "Who arrives first? You must show your working.", template),
      t(`${nA}:`), tbl(v.sa), t(`${nB}:`), tbl(v.sb),
      t(`Arrival times, in minutes after ${nA} sets off:`),
      answerLine(String(tA), " minutes", `${nA}:`),
      answerLine(String(v.ta + tB), " minutes", `${nB}:`),
      answerLine(answer, "", "Arrives first:"),
    ]);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const NP12_RATES = [np1201Multiplier, np1202RateMeaning, np1203SpeedMinutes, np1209CompareSpeeds] as unknown as QuestionFamily<never>[];
