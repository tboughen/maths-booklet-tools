/**
 * Question families for NP17.07 to NP17.11 (Year 10 Higher, one objective a lesson): equations of direct and inverse
 * proportion, as the NP17.07 to NP17.11 booklets ask them (a3-worksheets/NP17/NP17.0x-booklet/source.py).
 *
 * School method (Hanley scheme, METHODS.md, Tim 16 and 21 Nov 2026): a two-column ratio table, italic letter headings,
 * the first column the letter after "proportional to" (x, x², x³, √x, or 1 over it for inverse proportion), scaled to
 * 1 with one divisor or multiplier: the value in that row is k. Then the formula y = kx (kx², kx³, k√x, k/x ...), and
 * substitute to find y or solve to find x (divide by k, then square or cube root; for inverse, k ÷ y first).
 * Proportion is always in words ("y is inversely proportional to the square of x"), never the proportional-to sign.
 *
 * - np17.07-direct-formula: y = kx with x and y: find k and the formula, then y, then x.
 * - np17.07-direct-context: the question's own letters (£C and L metres): formula and a value, forwards and backwards.
 * - np17.08-power-formula: y = kx², kx³ and k√x with x and y: formula and y, then the positive x.
 * - np17.08-power-context: the same in context (a rolling ball, a logo, a pizza, a model tower, a pendulum).
 * - np17.09-inverse-formula: y = k/x with x and y: k from a 1 over x table, then y, then x.
 * - np17.09-inverse-context: workers and days, speed and time, gas pressure, taps, sharing a minibus.
 * - np17.10-inverse-power-formula: y = k/x², k/x³, k/√x with x and y.
 * - np17.10-inverse-power-context: lamp brightness, magnets, sound, beads, cubes in a box, guitar strings.
 * - np17.11-choose-model: a story in words; the pupil chooses the model and writes the headings (empty cross).
 * - np17.11-change-effect: x is doubled, tripled or halved: what happens to y (and the new value).
 * - np17.11-which-model: a table of values; find the formula that every pair fits.
 *
 * Template option `help` (B12, as the NP17.01 to NP17.06 families) on the 07 to 10 families: "full" (the default),
 * "headings" (only the headings printed) or "none" (blank paper; the whole table on the answers copy). The values,
 * key and answer of a seed never change with it.
 *
 * Exact numbers: every value is an exact fraction (engine/fraction.ts). Answers work through k; checks work again by
 * scaling straight from the pair given (no k), reading the printed numbers back, and roots found by trying whole
 * numbers in turn, never Math.sqrt.
 */
import type { FamilyLevel, Features, QuestionFamily } from "../engine/family";
import { compare, div, frac, mul, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { answerLine, card, text, working } from "./gm8-helpers";
import { cell, dec, h, isShort, NB, table, withHelp } from "./np17-review-helpers";

type Item = Card["items"][number];
export type Kind = "direct" | "inverse";
export type Power = 1 | 2 | 3 | 0.5;
export type Ask = "formula" | "y" | "x";
export type Model = readonly [Kind, Power];

const F = (n: number, d = 1) => frac(n, d);
/** An x value (whole, or with up to 2 decimal places) as an exact fraction. */
const X = (x: number) => frac(Math.round(x * 100), 100);
const part = (label: string, items: Item[]): Item => ({ type: "part", text: tidyEq(label), items }) as unknown as Item;
/** "x = 3" and a number with its unit never split across lines. */
// "When x = 4, y = 44." keeps its pair together, so "y = 44." never sits alone on the last line (P10).
const tidyEq = (s: string) => s.replace(/, (\*[A-Za-z]\* = )/g, `,${NB}$1`).replace(/ = /g, `${NB}=${NB}`);
const t = (s: string) => text(tidyEq(s));
/** An answer line holding a stacked fraction: not inline, so its row is tall enough and the fraction clears the line. */
const fracLine = (answer: string, prefix: string): Item => ({ ...(answerLine(answer, "", prefix) as object), inline: false }) as Item;

/* ------------------------------------------------------------------------------------------------------------ */
/* Exact model arithmetic                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

/** The ratio table's first column for x: x, x², x³ (by multiplying) or √x (x a perfect square). */
export function colOf(x: Fraction, p: Power): Fraction {
  if (p === 0.5) {
    if (x.d !== 1) throw new Error("A square root needs a whole number.");
    const r = Math.round(Math.sqrt(x.n));
    if (r * r !== x.n) throw new Error(`${x.n} is not a square number.`);
    return F(r);
  }
  let c = F(1);
  for (let i = 0; i < p; i++) c = mul(c, x);
  return c;
}
/** The same column found a second way: powers by repeated multiplication, a square root by trying 1, 2, 3 ... */
function colByCounting(x: Fraction, p: Power): Fraction {
  if (p !== 0.5) return [1, 2, 3].slice(0, p).reduce((c) => mul(c, x), F(1));
  for (let r = 1; r * r <= x.n; r++) if (r * r === x.n && x.d === 1) return F(r);
  throw new Error(`${x.n}/${x.d} is not a square number.`);
}
export const yOf = (kind: Kind, p: Power, k: Fraction, x: Fraction) => (kind === "direct" ? mul(k, colOf(x, p)) : div(k, colOf(x, p)));
/** The number whose column value is c: c itself, a whole square or cube root found by trying, or c² for √x. */
function rootByTrying(c: Fraction, p: Power): Fraction {
  if (p === 1) return c;
  if (p === 0.5) return mul(c, c);
  if (c.d !== 1) throw new Error("No whole root.");
  for (let r = 1; r <= 1000; r++) {
    const v = p === 2 ? r * r : r * r * r;
    if (v === c.n) return F(r);
    if (v > c.n) break;
  }
  throw new Error(`${c.n} has no whole root.`);
}
/** A printed decimal ("22.4", "0.125") read back digit by digit. */
export function readDec(s: string): Fraction {
  const [w, d = ""] = s.replace(/[\s\u00a0]/g, "").split(".");
  return F(Number(w) * 10 ** d.length + (d ? Number(d) : 0), 10 ** d.length);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Words, formulas and tables                                                                                   */
/* ------------------------------------------------------------------------------------------------------------ */

const powerWords = (p: Power, x: string) => (p === 1 ? `*${x}*` : p === 2 ? `the square of *${x}*` : p === 3 ? `the cube of *${x}*` : `the square root of *${x}*`);
export const proportionWords = (kind: Kind, p: Power, y: string, x: string) => `*${y}* is ${kind === "direct" ? "directly" : "inversely"} proportional to ${powerWords(p, x)}.`;
/** The right-hand side of the formula as the booklets write it: 2.5*x*, 3*x*², 3√*x*, {24/x}, {36/x²}, {20/√x}. */
export function formulaRhs(kind: Kind, p: Power, k: Fraction, x: string): string {
  const kk = dec(k);
  const xp = p === 1 ? x : p === 2 ? `${x}²` : p === 3 ? `${x}³` : `√${x}`;
  if (kind === "inverse") return `{${kk}/${xp}}`;
  return p === 0.5 ? `${kk}√*${x}*` : `${kk}*${x}*${p === 1 ? "" : p === 2 ? "²" : "³"}`;
}
export const formulaText = (kind: Kind, p: Power, k: Fraction, y: string, x: string) => `*${y}* = ${formulaRhs(kind, p, k, x)}`;
/** The ratio table's first heading: x, x², x³, √x, or 1 over one of them. */
const headOf = (kind: Kind, p: Power, x: string) => `${kind === "inverse" ? "1/" : ""}${p === 1 ? x : p === 2 ? `${x}²` : p === 3 ? `${x}³` : `√${x}`}`;
const cellOf = (kind: Kind, c: Fraction) => (kind === "inverse" ? `1/${cell(c)}` : cell(c));
const stepOf = (kind: Kind, c: Fraction) => `${kind === "inverse" ? "×" : "÷"} ${cell(c)}`;

type RatioSpec = { headings: { text: string; italic: boolean; hidden?: boolean; money?: boolean }[]; table: string[][]; steps: string[] };
/** The ratio table that scales the first column to 1: italic letter headings, the step beside the arrow. */
function kTable(kind: Kind, p: Power, x: string, y: string, x0: Fraction, y0: Fraction, k: Fraction, opts: { showFirst: boolean; cross: boolean; money?: boolean }): Item {
  const c0 = colOf(x0, p);
  const first = cellOf(kind, c0);
  const yc = (f: Fraction) => (opts.money ? yCellOf({ yUnit: "£" }, f) : cell(f));
  const rows = [[opts.showFirst ? first : h(first), yc(y0)], ["1", h(yc(k))]];
  const tbl = table([headOf(kind, p, x), y], rows, [h(stepOf(kind, c0))]) as unknown as { diagram: { spec: RatioSpec } };
  const spec = tbl.diagram.spec;
  for (const hd of spec.headings) hd.italic = true;
  // Money prints to 2 decimal places in the printed table too (83.40, 216.00), not only in the spec.
  if (opts.money) spec.headings[1].money = true;
  if (opts.cross) {
    for (const hd of spec.headings) hd.hidden = true;
    spec.table = spec.table.map((r) => r.map((c) => (c.startsWith("[") ? c : h(c))));
  }
  return tbl as unknown as Item;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Contexts                                                                                                     */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * One way of asking: the letters, the stem with the pair ({x} {y} bare numbers, {X} {Y} with units), what to ask
 * forwards ({X}) and backwards ({Y}), and the believable numbers: x values for the pair (xs) and asked (gs), k values,
 * and the range of every y printed or answered.
 */
export type Ctx = {
  name: string;
  kind: Kind;
  p: Power;
  plain: boolean;
  y: string;
  x: string;
  stem: string;
  askY: string;
  askX: string;
  /** "£" for money, else the unit printed after a y value ("" for none). */
  yUnit: string;
  xUnit: string;
  xs: readonly number[];
  gs: readonly number[];
  ks: readonly Fraction[];
  yMin: number;
  yMax: number;
  /** Every y printed in the question is a multiple of `step` (0.01 for money: whole pence; 0.5 days; 0.25 hours). */
  step: number;
  /** Every y found as an answer is a multiple of `astep`. */
  astep: number;
  /** x is a count (workers, taps, people): always whole. */
  count?: boolean;
  /** Shorter wording for np17.11-choose-model, whose stem and question print together: 35 words or fewer (rule L2). */
  brief?: Partial<Pick<Ctx, "stem" | "askY" | "askX">>;
};

/** True when y is a whole number of steps (0.25, 0.5, 0.01 ...). */
const stepOk = (y: Fraction, step: number) => div(y, frac(Math.round(step * 100), 100)).d === 1;
const range = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step + 1e-9) + 1 }, (_, i) => Math.round((a + i * step) * 1000) / 1000);
const fr = (xs: readonly number[]) => xs.map((x) => frac(Math.round(x * 1000), 1000));
const SQUARES = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225, 400];

function plainCtx(kind: Kind, p: Power, r: Pick<Ctx, "xs" | "gs" | "ks" | "yMin" | "yMax" | "step" | "astep">, y = "y", x = "x", name = "x and y"): Ctx {
  return {
    name, kind, p, plain: y === "y", y, x, yUnit: "", xUnit: "", ...r,
    stem: `${proportionWords(kind, p, y, x)} When *${x}* = {x}, *${y}* = {y}.`,
    askY: `Work out the value of *${y}* when *${x}* = {x}.`,
    askX: `Work out the ${p === 2 ? "positive " : ""}value of *${x}* when *${y}* = {y}.`,
  };
}

// Plain x and y: k whole, halves, tenths or quarters (NP17.07: 6, 3.5, 0.4, 2.5, 4.5; NP17.08: 3, 1.5, 0.5).
const K_DIRECT1 = fr([...range(2, 12), ...range(0.5, 9.5).filter((k) => k % 1), 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 1.2, 1.4, 1.6, 1.8, 2.4, 0.25, 0.75, 1.25]);
const K_POWER = fr([...range(2, 12), 0.5, 1.5, 2.5, 3.5, 4.5, 0.2, 0.25, 0.4]);
const PLAIN: Ctx[] = [
  plainCtx("direct", 1, { xs: range(2, 12), gs: [...range(2, 20), 25, 30, 40, 50, ...range(2.5, 19.5).filter((g) => g % 1)], ks: K_DIRECT1, yMin: 0.5, yMax: 500, step: 0.1, astep: 0.1 }),
  plainCtx("direct", 2, { xs: [...range(2, 6), 10], gs: [...range(2, 12), 15, 20], ks: K_POWER, yMin: 1, yMax: 2000, step: 0.1, astep: 0.01 }),
  plainCtx("direct", 3, { xs: [...range(2, 5), 10], gs: [...range(2, 6), 10], ks: fr([...range(2, 10), 0.5, 1.5, 2.5, 0.2]), yMin: 1, yMax: 5000, step: 0.1, astep: 0.01 }),
  plainCtx("direct", 0.5, { xs: SQUARES.slice(0, 9), gs: SQUARES, ks: fr([...range(2, 12), 0.5, 1.5, 2.5]), yMin: 1, yMax: 300, step: 0.1, astep: 0.01 }),
  plainCtx("inverse", 1, { xs: [...range(2, 12), 15, 20], gs: [...range(2, 20), 24, 25, 30, 40, ...range(2.5, 12.5).filter((g) => g % 1)], ks: fr(range(6, 240)), yMin: 0.2, yMax: 120, step: 0.1, astep: 0.01 }),
  plainCtx("inverse", 2, { xs: [...range(2, 5), 10], gs: [...range(2, 10), 20], ks: fr(range(8, 1000)), yMin: 0.1, yMax: 500, step: 0.1, astep: 0.01 }),
  plainCtx("inverse", 3, { xs: range(2, 5), gs: [...range(2, 6), 10], ks: fr(range(16, 2000)), yMin: 0.1, yMax: 500, step: 0.1, astep: 0.01 }),
  plainCtx("inverse", 0.5, { xs: SQUARES.slice(0, 8), gs: SQUARES, ks: fr(range(6, 240)), yMin: 0.2, yMax: 120, step: 0.1, astep: 0.01 }),
];

const pence = (lo: number, hi: number, step: number) => range(lo, hi, step).map((p) => frac(Math.round(p), 100));
/** Units a question letter is joined to by a no-break space ("*d*\u00a0cm"), so a letter never ends a line without its unit. */
const UNIT_WORDS = new Set(["mm", "cm", "cm²", "cm³", "m/s", "km", "km/h", "kg", "grams", "milligrams", "metres", "litres", "seconds", "minutes", "hours", "days", "kPa", "Hz", "lux", "newtons", "mW/m²"]);
export const glueUnits = (s: string) => s.replace(/(\*[A-Za-z]\*) (\S+)/g, (all, letter: string, next: string) => (UNIT_WORDS.has(next.replace(/[.,;:)]+$/, "")) ? `${letter}${NB}${next}` : all));
const glueAll = <T extends Partial<Pick<Ctx, "stem" | "askY" | "askX">>>(c: T): T => ({ ...c, ...Object.fromEntries((["stem", "askY", "askX"] as const).filter((k) => c[k]).map((k) => [k, glueUnits(c[k]!)])) });
const story = (c: Omit<Ctx, "plain">): Ctx => ({ ...glueAll(c), plain: false, ...(c.brief ? { brief: glueAll(c.brief) } : {}) });
/** np17.11-choose-model's shorter wording, by context: the same story and numbers, stem and question within 35 words. */
const BRIEF: Record<string, Partial<Pick<Ctx, "stem" | "askY" | "askX">>> = {
  tank: { stem: "The volume, *V* litres, of water in a tank is directly proportional to the time, *t* minutes, it fills. After {X} it holds {Y}.", askY: "Work out the volume after {X}.", askX: "Work out the time to hold {Y}." },
  taps: { stem: "The time, *t* minutes, to fill a tank is inversely proportional to the number of taps, *n*. With {X} on, it takes {Y}.", askY: "Work out the time with {X} on.", askX: "Work out how many taps fill it in {Y}." },
  spring: { stem: "The stretch, *E* cm, of a spring is directly proportional to the mass, *M* kg, on it. A mass of {X} stretches it {Y}.", askY: "Work out the stretch for {X}.", askX: "Work out the mass that stretches it {Y}." },
  minibus: { stem: "The cost each, £*C*, of hiring a minibus is inversely proportional to the number of people, *n*, sharing it. When {X} share, each pays {Y}.", askY: "Work out the cost each when {X} share.", askX: "Work out how many share when each pays {Y}." },
  builders: { stem: "The time, *T* days, to build a wall is inversely proportional to the number of builders, *n*. {X} take {Y}.", askY: "Work out how long {X} take.", askX: "Work out how many builders take {Y}." },
  journey: { askY: "Work out the time at {X}.", askX: "Work out the speed for a time of {Y}." },
  fish: { stem: "The mass, *M* grams, of a fish is directly proportional to the cube of its length, *L* cm. A fish {X} long has mass {Y}.", askY: "Work out the mass for length {X}.", askX: "Work out the length for mass {Y}." },
  pizza: { stem: "The cost, £*C*, of a pizza is directly proportional to the square of its diameter, *d* cm. A pizza {X} across costs {Y}.", askY: "Work out the cost of a pizza {X} across.", askX: "Work out the diameter of a pizza costing {Y}." },
  "ball mass": { askY: "Work out the mass for radius {X}.", askX: "Work out the radius for mass {Y}." },
  logo: { askY: "Work out the area for width {X}.", askX: "Work out the width for area {Y}." },
  tower: { askY: "Work out the volume for height {X}.", askX: "Work out the height for volume {Y}." },
  "ball rolls": { stem: "The distance, *d* metres, a ball rolls is directly proportional to the square of the time, *t* seconds. When *t* = {x}, *d* = {y}.", askY: "Work out the distance in {X}.", askX: "Work out the time to roll {Y}." },
  lamp: { stem: "The brightness, *B* lux, of a lamp is inversely proportional to the square of the distance, *d* metres. When *d* = {x}, *B* = {y}.", askY: "Work out the brightness {X} away.", askX: "Work out the distance where it is {Y}." },
  magnets: { stem: "The force, *F* newtons, between two magnets is inversely proportional to the square of the distance, *d* cm. When *d* = {x}, *F* = {y}.", askY: "Work out the force {X} apart.", askX: "Work out the distance for a force of {Y}." },
  sound: { stem: "The sound intensity, *I* mW/m², from a speaker is inversely proportional to the square of the distance, *r* metres. When *r* = {x}, *I* = {y}.", askY: "Work out the intensity at {X}.", askX: "Work out the distance where it is {Y}." },
};
export const CONTEXTS: Ctx[] = [
  // NP17.07: direct proportion, the question's own letters (booklet: fabric, spring, Ben's pay, petrol).
  story({ name: "fabric", kind: "direct", p: 1, y: "C", x: "L", yUnit: "£", xUnit: "metres", step: 0.01, astep: 0.01,
    stem: "The cost, £*C*, of some fabric is directly proportional to its length, *L* metres. {X} of the fabric cost {Y}.",
    askY: "Work out the cost of {X} of the fabric.", askX: "Work out the length of fabric that costs {Y}.",
    xs: range(2, 10), gs: [...range(2, 15), 20, 25, 2.5, 3.5, 4.5, 7.5, 12.5], ks: pence(150, 900, 10), yMin: 3, yMax: 200 }),
  story({ name: "spring", kind: "direct", p: 1, y: "E", x: "M", yUnit: "cm", xUnit: "kg", step: 0.1, astep: 0.1,
    stem: "A spring stretches *E* cm when a mass of *M* kg hangs on it. *E* is directly proportional to *M*. A mass of {X} stretches the spring {Y}.",
    askY: "Work out the stretch for a mass of {X}.", askX: "Work out the mass that stretches the spring {Y}.",
    xs: [2, 4, 5, 6, 8, 10], gs: [...range(1, 15), 2.5, 7.5, 12.5], ks: fr(range(0.5, 4, 0.1)), yMin: 1, yMax: 20 }),
  story({ name: "pay", kind: "direct", p: 1, y: "W", x: "h", yUnit: "£", xUnit: "hours", step: 0.01, astep: 0.01,
    stem: "Ben’s pay, £*W*, is directly proportional to the number of hours he works, *h*. He is paid {Y} for {X}.",
    askY: "Work out his pay for {X}.", askX: "Work out how many hours he works to be paid {Y}.",
    xs: [4, 5, 6, 8, 10, 12], gs: [...range(2, 40), 7.5, 12.5, 2.5], ks: pence(1200, 2000, 10), yMin: 10, yMax: 800 }),
  story({ name: "petrol", kind: "direct", p: 1, y: "d", x: "p", yUnit: "km", xUnit: "litres", step: 0.5, astep: 0.5,
    stem: "The distance a car travels, *d* km, is directly proportional to the petrol it uses, *p* litres. It travels {Y} on {X}.",
    askY: "Work out the distance it travels on {X}.", askX: "Work out the petrol it uses to travel {Y}.",
    xs: [5, 10, 20, 25, 30, 40, 50], gs: [...range(5, 60, 5), 2.5, 7.5, 12.5], ks: fr([...range(10, 20), 12.5, 13.5, 14.5, 16.5]), yMin: 20, yMax: 1000 }),
  story({ name: "tank", kind: "direct", p: 1, y: "V", x: "t", yUnit: "litres", xUnit: "minutes", step: 0.5, astep: 0.5,
    stem: "Water flows into a tank. The volume of water, *V* litres, is directly proportional to the time, *t* minutes, it has been filling. After {X} there are {Y} of water in the tank.",
    askY: "Work out the volume of water after {X}.", askX: "Work out how long it takes to put {Y} of water in the tank.",
    xs: [2, 3, 4, 5, 6, 8, 10, 12, 15, 20], gs: range(2, 60), ks: fr([...range(2, 25), 2.5, 7.5, 12.5]), yMin: 4, yMax: 1500 }),
  // NP17.08: direct proportion to a square, a cube or a square root.
  story({ name: "ball rolls", kind: "direct", p: 2, y: "d", x: "t", yUnit: "m", xUnit: "seconds", step: 0.5, astep: 0.25,
    stem: "The distance, *d* metres, a ball rolls down a slope is directly proportional to the square of the time, *t* seconds. When *t* = {x}, *d* = {y}.",
    askY: "Work out the distance the ball rolls in {X}.", askX: "Work out the time the ball takes to roll {Y}.",
    xs: [2, 3, 4, 5], gs: range(2, 10), ks: fr([0.5, 1.5, 2, 2.5, 3, 0.25, 0.75]), yMin: 1, yMax: 300 }),
  story({ name: "logo", kind: "direct", p: 2, y: "A", x: "w", yUnit: "cm²", xUnit: "cm", step: 0.25, astep: 0.25,
    stem: "The area, *A* cm², of a logo is directly proportional to the square of its width, *w* cm. When *w* = {x}, *A* = {y}.",
    askY: "Work out the area of the logo when its width is {X}.", askX: "Work out the width of the logo when its area is {Y}.",
    xs: [2, 3, 4, 5, 6, 10], gs: [...range(2, 15), 20], ks: fr([0.5, 1.5, 2, 2.5, 3, 4, 0.75]), yMin: 2, yMax: 1500 }),
  story({ name: "pizza", kind: "direct", p: 2, y: "C", x: "d", yUnit: "£", xUnit: "cm", step: 0.01, astep: 0.01,
    stem: "The cost, £*C*, of a pizza is directly proportional to the square of its diameter, *d* cm. A pizza of diameter {X} costs {Y}.",
    askY: "Work out the cost of a pizza of diameter {X}.", askX: "Work out the diameter of a pizza that costs {Y}.",
    xs: [10, 20, 30], gs: [15, 20, 25, 30, 35, 40], ks: fr([0.01, 0.012, 0.015, 0.008]), yMin: 1.5, yMax: 25 }),
  story({ name: "ball mass", kind: "direct", p: 3, y: "m", x: "r", yUnit: "g", xUnit: "cm", step: 0.5, astep: 0.5,
    stem: "The mass, *m* grams, of a ball is directly proportional to the cube of its radius, *r* cm. When *r* = {x}, *m* = {y}.",
    askY: "Work out the mass of a ball of radius {X}.", askX: "Work out the radius of a ball of mass {Y}.",
    xs: [2, 3, 4, 5], gs: range(2, 6), ks: fr([3, 4, 5, 6, 8, 10, 12, 2.5]), yMin: 10, yMax: 3000 }),
  story({ name: "tower", kind: "direct", p: 3, y: "V", x: "h", yUnit: "cm³", xUnit: "cm", step: 0.5, astep: 0.5,
    stem: "The volume, *V* cm³, of a model tower is directly proportional to the cube of its height, *h* cm. When *h* = {x}, *V* = {y}.",
    askY: "Work out the volume of a model tower of height {X}.", askX: "Work out the height of a model tower of volume {Y}.",
    xs: [10, 20, 30], gs: [10, 15, 20, 25, 30, 40, 50], ks: fr([0.02, 0.025, 0.04, 0.05]), yMin: 5, yMax: 10000 }),
  story({ name: "fish", kind: "direct", p: 3, y: "M", x: "L", yUnit: "g", xUnit: "cm", step: 0.1, astep: 0.1,
    stem: "The mass, *M* grams, of a fish is directly proportional to the cube of its length, *L* cm. A fish of length {X} has a mass of {Y}.",
    askY: "Work out the mass of a fish of length {X}.", askX: "Work out the length of a fish of mass {Y}.",
    xs: [10, 20, 30], gs: [10, 15, 20, 25, 30, 40, 50], ks: fr([0.01, 0.012, 0.015, 0.008]), yMin: 8, yMax: 2000 }),
  story({ name: "pendulum", kind: "direct", p: 0.5, y: "T", x: "L", yUnit: "seconds", xUnit: "cm", step: 0.1, astep: 0.1,
    stem: "The time, *T* seconds, a pendulum takes to swing is directly proportional to the square root of its length, *L* cm. When *L* = {x}, *T* = {y}.",
    askY: "Work out the time for a pendulum of length {X}.", askX: "Work out the length of a pendulum that takes {Y}.",
    xs: [25, 36, 49, 64, 81, 100, 144], gs: [16, ...SQUARES.slice(2)], ks: fr([0.2]), yMin: 0.5, yMax: 4 }),
  story({ name: "wave", kind: "direct", p: 0.5, y: "v", x: "d", yUnit: "m/s", xUnit: "m", step: 0.1, astep: 0.1,
    stem: "The speed, *v* m/s, of a wave is directly proportional to the square root of the depth of the water, *d* metres. When *d* = {x}, *v* = {y}.",
    askY: "Work out the speed of a wave in water {X} deep.", askX: "Work out the depth of water where a wave travels at {Y}.",
    xs: [4, 9, 16, 25, 36, 49, 64, 100], gs: SQUARES, ks: fr([3, 3.1, 3.2]), yMin: 5, yMax: 70 }),
  // The question's letters with no story (NP17.08 Q16 to Q18, NP17.10 Q14).
  plainCtx("direct", 2, { xs: [...range(2, 6), 10], gs: [...range(2, 12), 15, 20], ks: K_POWER, yMin: 1, yMax: 2000, step: 0.1, astep: 0.01 }, "P", "n", "P and n"),
  plainCtx("direct", 3, { xs: [...range(2, 5), 10], gs: [...range(2, 6), 10], ks: fr([...range(2, 10), 0.5, 1.5, 2.5]), yMin: 1, yMax: 5000, step: 0.1, astep: 0.01 }, "A", "r", "A and r"),
  plainCtx("direct", 0.5, { xs: SQUARES.slice(0, 9), gs: SQUARES, ks: fr([...range(2, 12), 0.5, 1.5, 2.5]), yMin: 1, yMax: 300, step: 0.1, astep: 0.01 }, "P", "Q", "P and Q"),
  // NP17.09: inverse proportion in context (workers, journeys, gas, taps, a minibus).
  story({ name: "builders", kind: "inverse", p: 1, y: "T", x: "n", yUnit: "days", xUnit: "builders", step: 0.5, astep: 0.5, count: true,
    stem: "The time, *T* days, it takes to build a wall is inversely proportional to the number of builders, *n*. {X} take {Y} to build the wall.",
    askY: "Work out how long {X} take to build the wall.", askX: "Work out how many builders build the wall in {Y}.",
    xs: range(2, 10), gs: range(2, 15), ks: fr(range(12, 120)), yMin: 1, yMax: 60 }),
  story({ name: "journey", kind: "inverse", p: 1, y: "t", x: "v", yUnit: "hours", xUnit: "km/h", step: 0.25, astep: 0.25,
    stem: "The time, *t* hours, a journey takes is inversely proportional to the average speed, *v* km/h. At {X} the journey takes {Y}.",
    askY: "Work out the time the journey takes at {X}.", askX: "Work out the average speed for the journey to take {Y}.",
    xs: [...range(20, 100, 10), 25, 45, 75], gs: [...range(20, 100, 10), 25, 45, 75], ks: fr(range(30, 400, 10)), yMin: 0.25, yMax: 8 }),
  story({ name: "gas", kind: "inverse", p: 1, y: "P", x: "V", yUnit: "kPa", xUnit: "litres", step: 1, astep: 0.5,
    stem: "The pressure, *P* kPa, of some gas is inversely proportional to its volume, *V* litres. When *V* = {x}, *P* = {y}.",
    askY: "Work out the pressure when the volume is {X}.", askX: "Work out the volume when the pressure is {Y}.",
    xs: range(2, 20), gs: [...range(2, 25), 30, 40, 50], ks: fr(range(100, 2400, 100)), yMin: 20, yMax: 600 }),
  story({ name: "taps", kind: "inverse", p: 1, y: "t", x: "n", yUnit: "minutes", xUnit: "taps", step: 0.5, astep: 0.5, count: true,
    stem: "The time, *t* minutes, to fill a tank is inversely proportional to the number of taps, *n*, filling it. With {X} on, it takes {Y}.",
    askY: "Work out how long it takes with {X} on.", askX: "Work out how many taps fill the tank in {Y}.",
    xs: range(2, 6), gs: range(2, 10), ks: fr(range(24, 240, 6)), yMin: 3, yMax: 120 }),
  story({ name: "minibus", kind: "inverse", p: 1, y: "C", x: "n", yUnit: "£", xUnit: "people", step: 0.01, astep: 0.01, count: true,
    stem: "The cost for each person, £*C*, of hiring a minibus is inversely proportional to the number of people, *n*, who share it. When {X} share it, each pays {Y}.",
    askY: "Work out what each person pays when {X} share it.", askX: "Work out how many people share it when each pays {Y}.",
    xs: range(4, 16), gs: range(2, 16), ks: fr(range(60, 300, 10)), yMin: 4, yMax: 150 }),
  // NP17.10: inverse proportion to a square, a cube or a square root.
  story({ name: "lamp", kind: "inverse", p: 2, y: "B", x: "d", yUnit: "lux", xUnit: "m", step: 0.5, astep: 0.1,
    stem: "The brightness, *B* lux, of a lamp is inversely proportional to the square of the distance, *d* metres, from it. When *d* = {x}, *B* = {y}.",
    askY: "Work out the brightness {X} from the lamp.", askX: "Work out the distance from the lamp where the brightness is {Y}.",
    xs: range(2, 5), gs: range(2, 10), ks: fr(range(100, 1800, 4)), yMin: 1, yMax: 450 }),
  story({ name: "magnets", kind: "inverse", p: 2, y: "F", x: "d", yUnit: "N", xUnit: "cm", step: 0.1, astep: 0.05,
    stem: "The force, *F* newtons, between two magnets is inversely proportional to the square of the distance, *d* cm, between them. When *d* = {x}, *F* = {y}.",
    askY: "Work out the force when the magnets are {X} apart.", askX: "Work out the distance between the magnets when the force is {Y}.",
    xs: range(2, 5), gs: range(2, 10), ks: fr(range(2, 250)), yMin: 0.1, yMax: 10 }),
  story({ name: "sound", kind: "inverse", p: 2, y: "I", x: "r", yUnit: "mW/m²", xUnit: "m", step: 0.1, astep: 0.01,
    stem: "The intensity, *I* mW/m², of the sound from a speaker is inversely proportional to the square of the distance, *r* metres, from it. When *r* = {x}, *I* = {y}.",
    askY: "Work out the intensity {X} from the speaker.", askX: "Work out the distance from the speaker where the intensity is {Y}.",
    xs: range(2, 5), gs: range(2, 10), ks: fr(range(4, 400)), yMin: 0.05, yMax: 100 }),
  story({ name: "beads", kind: "inverse", p: 3, y: "N", x: "r", yUnit: "beads", xUnit: "mm", step: 1, astep: 1,
    stem: "The number of beads, *N*, that fill a jar is inversely proportional to the cube of the radius, *r* mm, of each bead. When *r* = {x}, *N* = {y}.",
    askY: "Work out how many beads of radius {X} fill the jar.", askX: "Work out the radius of the beads when {Y} fill the jar.",
    xs: range(2, 5), gs: [...range(2, 6), 10], ks: fr(range(1000, 64000, 1000)), yMin: 10, yMax: 8000 }),
  story({ name: "cubes", kind: "inverse", p: 3, y: "n", x: "e", yUnit: "cubes", xUnit: "cm", step: 1, astep: 1,
    stem: "The number of cubes, *n*, that fill a box is inversely proportional to the cube of the edge length, *e* cm, of each cube. When *e* = {x}, *n* = {y}.",
    askY: "Work out how many cubes of edge {X} fill the box.", askX: "Work out the edge length of the cubes when {Y} fill the box.",
    xs: range(2, 5), gs: [...range(2, 6), 10], ks: fr(range(1000, 64000, 1000)), yMin: 2, yMax: 8000 }),
  story({ name: "string", kind: "inverse", p: 0.5, y: "f", x: "m", yUnit: "Hz", xUnit: "mg", step: 1, astep: 0.5,
    stem: "The frequency, *f* Hz, of a guitar string is inversely proportional to the square root of the string’s mass, *m* milligrams. When *m* = {x}, *f* = {y}.",
    askY: "Work out the frequency of a string of mass {X}.", askX: "Work out the mass of a string with a frequency of {Y}.",
    // Guitar strings weigh about 0.4 to 4 g: 400 to 3600 mg, square numbers so the root is whole.
    xs: [400, 900, 1600, 2500], gs: [400, 625, 900, 1225, 1600, 2025, 2500, 3025, 3600], ks: fr(range(2400, 36000, 120)), yMin: 80, yMax: 1200 }),
].map((c) => (BRIEF[c.name] ? { ...c, brief: glueAll(BRIEF[c.name]) } : c));

/** Money to 2 decimal places, as exam answers print it: "24.00", "189.60". */
export const moneyCell = (y: Fraction) => (Number(cell(mul(y, F(100)))) / 100).toFixed(2);
/** A y value in a ratio table: money always to 2 decimal places. */
const yCellOf = (c: Pick<Ctx, "yUnit">, y: Fraction) => (c.yUnit === "£" && isShort(y, 2) ? moneyCell(y) : cell(y));
/** Time units that take the singular after 1: "1 hour", never "1 hours" (y can be 1 in the journey story). */
const SINGULAR: Record<string, string> = { hours: "hour", days: "day", minutes: "minute", seconds: "second" };
/** The unit after a number, singular for 1. */
const unitAfter = (u: string, n: string) => (u ? `${NB}${n === "1" ? (SINGULAR[u] ?? u) : u}` : "");
export function yText(c: Ctx, y: Fraction): string {
  if (c.yUnit === "£") return `£${moneyCell(y)}`;
  const n = dec(y);
  return `${n}${unitAfter(c.yUnit, n)}`;
}
export const xText = (c: Ctx, x: Fraction) => { const n = dec(x); return `${n}${unitAfter(c.xUnit, n)}`; };
const fill = (s: string, c: Ctx, x: Fraction, y: Fraction) =>
  s.replace("{x}", dec(x)).replace("{y}", c.yUnit === "£" ? moneyCell(y) : dec(y)).replace("{X}", xText(c, x)).replace("{Y}", yText(c, y));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------------------------------------------------ */
/* The family maker for NP17.07 to NP17.10 and np17.11-choose-model                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export type ModelLevel = FamilyLevel & { ask: Ask; models: readonly Model[]; plain: boolean; cross?: boolean };
export type ModelValues = { ctx: number; ask: Ask; x0: number; k: Fraction; g: number };

const sameModel = (c: Ctx, m: Model) => c.kind === m[0] && c.p === m[1];

function makeModelFamily(spec: { id: string; objective: string; title: string; levels: readonly ModelLevel[]; help: boolean }): QuestionFamily<ModelValues> {
  const allowed = (level: number) => {
    const l = spec.levels[level - 1];
    return CONTEXTS_ALL.map((c, i) => [c, i] as const).filter(([c]) => c.plain === l.plain && l.models.some((m) => sameModel(c, m))).map(([, i]) => i);
  };
  // Every question each context allows at a level, found once (the family's own rules choose them), so a draw is
  // a context and then one of its questions, never a long run of refused draws.
  const cache = new Map<number, ModelValues[][]>();
  const options = (level: number) => {
    let o = cache.get(level);
    if (!o) {
      const l = spec.levels[level - 1];
      o = allowed(level).map((ci) => {
        const c = CONTEXTS_ALL[ci];
        const out: ModelValues[] = [];
        for (const x0 of c.xs) for (const k of c.ks) for (const g of l.ask === "formula" ? [x0] : c.gs) {
          const v = { ctx: ci, ask: l.ask, x0, k, g };
          if (!fam.problems(v, level).length) out.push(v);
        }
        return out;
      }).filter((x) => x.length);
      cache.set(level, o);
    }
    return o;
  };

  const fam: QuestionFamily<ModelValues> = {
    id: spec.id,
    version: 1,
    objective: spec.objective,
    title: spec.title,
    levels: spec.levels.map(({ level, name, adds }) => ({ level, name, adds })),

    draw(r, level) {
      const o = options(level);
      if (!o.length) return null;
      const opts = r.pick(o);
      // Find-x questions pick the answer first, so small roots (2, 3) come up as often as 10.
      if (spec.levels[level - 1].ask !== "x") return r.pick(opts);
      const gs = [...new Set(opts.map((v) => v.g))];
      const g = r.pick(gs);
      return r.pick(opts.filter((v) => v.g === g));
    },

    problems(v, level) {
      const out: string[] = [];
      const l = spec.levels[level - 1];
      if (!allowed(level).includes(v.ctx)) out.push("The model or context belongs to another level.");
      if (v.ask !== l.ask) out.push("The question type belongs to another level.");
      const c = CONTEXTS_ALL[v.ctx];
      if (!c) return [...out, "No such context."];
      const x0 = X(v.x0), g = X(v.g), k = v.k;
      if (k.n === k.d) out.push("k is not 1 (no formula y = x).");
      if (c.kind === "inverse" && k.d !== 1) out.push("k is a whole number for inverse proportion.");
      if (!isShort(k, 3) || cell(k).length > 6) out.push("k is a short decimal.");
      if (compare(k, F(9999)) > 0) out.push("k is below 10 000.");
      let c0: Fraction, y0: Fraction;
      try { c0 = colOf(x0, c.p); y0 = yOf(c.kind, c.p, k, x0); } catch { return [...out, "x is a square number for a square root."]; }
      if (compare(c0, F(2)) < 0) out.push("The ratio table never divides or multiplies by 1.");
      if (!stepOk(y0, c.step)) out.push(c.yUnit === "£" ? "Money is whole pence." : `y given is a multiple of ${c.step}.`);
      else if (yCellOf(c, y0).length > 6 || (c.yUnit === "£" && yCellOf(c, k).length > 6) || cellOf(c.kind, c0).length > 6) out.push("Every ratio table value is at most 6 characters.");
      if (compare(y0, F(Math.round(c.yMin * 100), 100)) < 0 || compare(y0, F(c.yMax)) > 0) out.push("The pair given is believable for the context.");
      if (v.ask !== "formula") {
        if (v.g === v.x0) out.push("The value asked about differs from the pair given.");
        let Y: Fraction;
        try { Y = yOf(c.kind, c.p, k, g); } catch { return [...out, "x is a square number for a square root."]; }
        const st = v.ask === "x" ? c.step : c.astep;
        if (!stepOk(Y, st)) out.push(c.yUnit === "£" ? "Money is whole pence." : `y is a multiple of ${st}.`);
        if (compare(Y, F(Math.round(c.yMin * 100), 100)) < 0 || compare(Y, F(c.yMax)) > 0) out.push("The value is believable for the context.");
        if (compare(Y, y0) === 0) out.push("The new y differs from the y given.");
        if (v.ask === "y" && g.d !== 1) out.push("The x given is whole.");
        if (v.ask === "x" && (!isShort(g, 1) || (c.count && g.d !== 1) || (c.p !== 1 && g.d !== 1))) out.push("The x found is whole (or one decimal place for y = kx and y = k/x).");
        if (v.ask === "x" && compare(g, k) === 0) out.push("The x found is not k (a hidden cue).");
      }
      return out;
    },

    answer(v) {
      const c = CONTEXTS_ALL[v.ctx];
      if (v.ask === "formula") return formulaText(c.kind, c.p, v.k, c.y, c.x);
      return v.ask === "y" ? yText(c, yOf(c.kind, c.p, v.k, X(v.g))) : xText(c, X(v.g));
    },

    // A second way: scale straight from the printed pair, with no k (direct: y × (new column ÷ old column); inverse:
    // y × (old column ÷ new column)); x by the same scaling backwards, then a root found by trying whole numbers.
    check(v) {
      const c = CONTEXTS_ALL[v.ctx];
      const x0 = X(v.x0), g = X(v.g);
      const y0 = readDec(cell(yOf(c.kind, c.p, v.k, x0)));
      const c0 = colByCounting(x0, c.p);
      if (v.ask === "formula") return formulaText(c.kind, c.p, c.kind === "direct" ? div(y0, c0) : mul(y0, c0), c.y, c.x);
      if (v.ask === "y") {
        const cg = colByCounting(g, c.p);
        return yText(c, c.kind === "direct" ? mul(y0, div(cg, c0)) : mul(y0, div(c0, cg)));
      }
      const Y = readDec(cell(yOf(c.kind, c.p, v.k, g)));
      const cg = c.kind === "direct" ? mul(c0, div(Y, y0)) : mul(c0, div(y0, Y));
      return xText(c, rootByTrying(cg, c.p));
    },

    key: (v) => {
      const c = CONTEXTS_ALL[v.ctx];
      return `${c.kind}|${c.p}|${v.ask}|${v.x0}|${v.k.n}/${v.k.d}|${v.ask === "formula" ? "" : v.g}`;
    },
    features: (v): Features => {
      const c = CONTEXTS_ALL[v.ctx];
      return { model: `${c.kind} ${c.p}`, context: c.name, k: v.k.d === 1 ? "whole" : "decimal" };
    },

    card(v, _template, level) {
      const c = CONTEXTS_ALL[v.ctx];
      const l = spec.levels[(level ?? 1) - 1];
      const x0 = X(v.x0), g = X(v.g), k = v.k;
      const y0 = yOf(c.kind, c.p, k, x0), Y = yOf(c.kind, c.p, k, g);
      const cross = !!l?.cross;
      // The square, cube or root is the pupil's first step when the column is not x itself, as NP17.08 Q1 and
      // NP17.10 Q1 print it: direct powers hide it, inverse powers print 1 over it.
      // The ratio table tool takes no √ in a heading, so a square-root model writes its first step on a line instead
      // (√x = 4), then scales in the working space: k = y ÷ √x (direct) or y × √x (inverse).
      const tbl: Item = c.p === 0.5
        ? answerLine(cell(colOf(x0, 0.5)), "", `Square root first: √*${c.x}* =`)
        : kTable(c.kind, c.p, c.x, c.y, x0, y0, k, { showFirst: c.p === 1 || c.kind === "inverse", cross, money: c.yUnit === "£" });
      const rhs = formulaRhs(c.kind, c.p, k, c.x);
      const find = `Find a formula for *${c.y}* in terms of *${c.x}*.`;
      const money = c.yUnit === "£";
      const valueLine = () => {
        if (v.ask === "x") return c.plain ? answerLine(dec(g), "", `*${c.x}* =`) : answerLine(dec(g), unitAfter(c.xUnit, dec(g)), "");
        if (money) return answerLine(yText(c, Y), "", "");
        return c.plain ? answerLine(dec(Y), "", `*${c.y}* =`) : answerLine(dec(Y), unitAfter(c.yUnit, dec(Y)), "");
      };
      // np17.11-choose-model prints stem and question together, so it takes the shorter wording (35 words or fewer).
      const w = cross && c.brief ? { ...c, ...c.brief } : c;
      const stem = capital(fill(w.stem, c, x0, y0));
      const ask = v.ask === "y" ? fill(w.askY, c, g, Y) : fill(w.askX, c, g, Y);
      const formulaLine = c.kind === "inverse" ? fracLine(rhs, `*${c.y}* =`) : answerLine(rhs, "", `*${c.y}* =`);
      if (v.ask === "formula") return card([t(stem), t(find), tbl, formulaLine]);
      if (cross) return card([t(stem), t(ask), tbl, working(10), valueLine()]);
      const first = c.p === 0.5 ? [tbl, working(10)] : [tbl];
      return card([t(stem), ...first, part(find, [formulaLine]), part(ask, [working(v.ask === "x" ? 14 : 10), valueLine()])]);
    },
  };
  return spec.help ? withHelp(fam) : fam;
}

const CONTEXTS_ALL: Ctx[] = [...PLAIN, ...CONTEXTS];
export { CONTEXTS_ALL };

const D1: Model = ["direct", 1], D2: Model = ["direct", 2], D3: Model = ["direct", 3], DH: Model = ["direct", 0.5];
const I1: Model = ["inverse", 1], I2: Model = ["inverse", 2], I3: Model = ["inverse", 3], IH: Model = ["inverse", 0.5];

export const directFormula = makeModelFamily({
  id: "np17.07-direct-formula", objective: "NP17.07", title: "Direct proportion: y = kx", help: true,
  levels: [
    { level: 1, name: "Find the formula", adds: "y is directly proportional to x: scale the ratio table x | y to x = 1; that y is k, so y = kx.", ask: "formula", models: [D1], plain: true },
    { level: 2, name: "Find y", adds: "Write the formula, then substitute the new x.", ask: "y", models: [D1], plain: true },
    { level: 3, name: "Find x", adds: "Write the formula, then solve kx = y: divide y by k.", ask: "x", models: [D1], plain: true },
  ],
});

export const directContext = makeModelFamily({
  id: "np17.07-direct-context", objective: "NP17.07", title: "Direct proportion formulas in context", help: true,
  levels: [
    { level: 1, name: "The question’s letters", adds: "A story with its own letters (£C and L metres): the letter after “proportional to” heads the first column; formula, then a value.", ask: "y", models: [D1], plain: false },
    { level: 2, name: "Work backwards", adds: "The formula, then the value of the first letter that gives the amount asked about.", ask: "x", models: [D1], plain: false },
  ],
});

export const powerFormula = makeModelFamily({
  id: "np17.08-power-formula", objective: "NP17.08", title: "Direct proportion to a square, cube or square root", help: true,
  levels: [
    { level: 1, name: "Squares: find y", adds: "Square x first, scale x² | y to 1: y = kx², then substitute.", ask: "y", models: [D2], plain: true },
    { level: 2, name: "Squares: find x", adds: "Divide by k, then square root: the positive value of x.", ask: "x", models: [D2], plain: true },
    { level: 3, name: "Cubes: find y", adds: "Cube x first: y = kx³, then substitute.", ask: "y", models: [D3], plain: true },
    { level: 4, name: "Cubes: find x", adds: "Divide by k, then find the number cubed.", ask: "x", models: [D3], plain: true },
    { level: 5, name: "Square roots", adds: "y is directly proportional to the square root of x: √x | y, y = k√x; find y or x.", ask: "y", models: [DH], plain: true },
  ],
});

export const powerContext = makeModelFamily({
  id: "np17.08-power-context", objective: "NP17.08", title: "Squares, cubes and roots in context", help: true,
  levels: [
    { level: 1, name: "Squares and cubes: a value", adds: "A story or the question’s letters: square or cube first, the formula, then a value.", ask: "y", models: [D2, D3], plain: false },
    { level: 2, name: "Squares and cubes: work backwards", adds: "The formula, then divide by k and take the square or cube root.", ask: "x", models: [D2, D3], plain: false },
    { level: 3, name: "Square roots", adds: "Directly proportional to the square root (a pendulum, a wave): the formula, then a value.", ask: "y", models: [DH], plain: false },
  ],
});

export const inverseFormula = makeModelFamily({
  id: "np17.09-inverse-formula", objective: "NP17.09", title: "Inverse proportion: y = k/x", help: true,
  levels: [
    { level: 1, name: "Find the formula", adds: "y is inversely proportional to x: write 1 over x, scale it to 1 (× x); that y is k, so y = k/x.", ask: "formula", models: [I1], plain: true },
    { level: 2, name: "Find y", adds: "Write the formula, then substitute: y = k ÷ x.", ask: "y", models: [I1], plain: true },
    { level: 3, name: "Find x", adds: "Write the formula, then x = k ÷ y.", ask: "x", models: [I1], plain: true },
  ],
});

export const inverseContext = makeModelFamily({
  id: "np17.09-inverse-context", objective: "NP17.09", title: "Inverse proportion formulas in context", help: true,
  levels: [
    { level: 1, name: "The question’s letters", adds: "Workers and days, speed and time, gas, taps, a shared minibus: 1 over the first letter, formula, then a value.", ask: "y", models: [I1], plain: false },
    { level: 2, name: "Work backwards", adds: "The formula, then the first letter = k ÷ the value given.", ask: "x", models: [I1], plain: false },
  ],
});

export const inversePowerFormula = makeModelFamily({
  id: "np17.10-inverse-power-formula", objective: "NP17.10", title: "Inverse proportion to a square, cube or square root", help: true,
  levels: [
    { level: 1, name: "Squares: find y", adds: "1 over x², scaled to 1: y = k/x², then substitute.", ask: "y", models: [I2], plain: true },
    { level: 2, name: "Squares: find x", adds: "k ÷ y gives x², then square root: the positive value of x.", ask: "x", models: [I2], plain: true },
    { level: 3, name: "Cubes: find y", adds: "1 over x³: y = k/x³, then substitute.", ask: "y", models: [I3], plain: true },
    { level: 4, name: "Cubes: find x", adds: "k ÷ y gives x³, then find the number cubed.", ask: "x", models: [I3], plain: true },
    { level: 5, name: "Square roots", adds: "y is inversely proportional to the square root of x: y = k/√x, then substitute.", ask: "y", models: [IH], plain: true },
  ],
});

export const inversePowerContext = makeModelFamily({
  id: "np17.10-inverse-power-context", objective: "NP17.10", title: "Inverse squares, cubes and roots in context", help: true,
  levels: [
    { level: 1, name: "Squares: a value", adds: "Lamp brightness, magnets, sound from a speaker: 1 over the square, the formula, then a value.", ask: "y", models: [I2], plain: false },
    { level: 2, name: "Squares: work backwards", adds: "k ÷ the value gives the square; square root for the distance.", ask: "x", models: [I2], plain: false },
    { level: 3, name: "Cubes and square roots", adds: "Inversely proportional to the cube or the square root (beads, cubes in a box, guitar strings): formula, then a value.", ask: "y", models: [I3, IH], plain: false },
  ],
});

export const chooseModel = makeModelFamily({
  id: "np17.11-choose-model", objective: "NP17.11", title: "Choose the proportion model from the words", help: false,
  levels: [
    { level: 1, name: "Direct or inverse", adds: "A story in words: choose y = kx or y = k/x, write the headings in the empty cross, then the value asked for.", ask: "y", models: [D1, I1], plain: false, cross: true },
    { level: 2, name: "Squares and cubes", adds: "Choose from the words “square”, “cube”, “directly”, “inversely”: x², x³ or 1 over x² first.", ask: "y", models: [D2, D3, I2], plain: false, cross: true },
    { level: 3, name: "Work backwards", adds: "Any of the models: find k, then the first letter for the value given.", ask: "x", models: [D1, I1, D2, D3, I2], plain: false, cross: true },
  ],
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.11-change-effect                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

/** x changes by a factor: doubled, tripled, halved, multiplied by 4, divided by 3 (as a fraction). */
const CHANGES = [["doubled", 2, 1], ["tripled", 3, 1], ["halved", 1, 2], ["multiplied by 4", 4, 1], ["multiplied by 5", 5, 1], ["divided by 3", 1, 3], ["multiplied by 10", 10, 1]] as const;
// Stories for level 3: [stem with {X} {Y}, what changes, y unit, model, y values allowed (pair), the change words used].
// Stem, change and question stay within 35 words (rule L2).
const EFFECT_STORIES = [
  ["The braking distance of a car is directly proportional to the square of its speed. At {X} km/h it is {Y} m.", "The speed is {c}.", "Work out the new braking distance.", "m", "direct", 2, [20, 30, 40, 50], [2, 3, 4.5, 6, 8, 12.5, 14, 18]],
  ["The brightness of a lamp is inversely proportional to the square of the distance from it. At {X} m it is {Y} lux.", "The distance is {c}.", "Work out the new brightness.", "lux", "inverse", 2, [1, 2, 3, 4], [36, 48, 72, 90, 144, 180, 360]],
  ["The time a job takes is inversely proportional to the number of workers. {X} workers take {Y} days.", "The number of workers is {c}.", "Work out the new time.", "days", "inverse", 1, [2, 3, 4, 6], [12, 15, 18, 20, 24, 30, 36]],
  ["The mass of a ball is directly proportional to the cube of its radius. A ball of radius {X} cm has mass {Y} g.", "The radius is {c}.", "Work out the new mass.", "g", "direct", 3, [1, 2, 3], [4, 5, 8, 10, 12, 15]],
  ["The cost of a pizza is directly proportional to the square of its diameter. A pizza of diameter {X} cm costs £{Y}.", "The diameter is {c}.", "Work out the new cost.", "£", "direct", 2, [10, 15, 20], [2, 3, 4, 5, 6]],
] as const;

export type EffectValues = { level: number; kind: Kind; p: 1 | 2 | 3; change: number; story: number; x0: number; y0: number };
const factorOf = (v: EffectValues) => F(CHANGES[v.change][1], CHANGES[v.change][2]);
/** How y changes as a factor: the x factor to the power, upside down for inverse proportion. */
function yFactor(v: EffectValues): Fraction {
  let f = F(1);
  for (let i = 0; i < v.p; i++) f = mul(f, factorOf(v));
  return v.kind === "direct" ? f : div(F(1), f);
}
const effectWords = (f: Fraction) => (f.d === 1 ? `multiplied by ${f.n}` : f.n === 1 ? `divided by ${f.d}` : `multiplied by {${f.n}/${f.d}}`);

export const changeEffect: QuestionFamily<EffectValues> = {
  id: "np17.11-change-effect",
  version: 1,
  objective: "NP17.11",
  title: "What happens to y when x changes",
  levels: [
    { level: 1, name: "Direct or inverse", adds: "x is doubled, tripled or halved: y = kx changes the same way, y = k/x the opposite way.", },
    { level: 2, name: "Squares and cubes", adds: "With x² or x³ the change is squared or cubed: double x and y = kx² is multiplied by 4, y = k/x² divided by 4." },
    { level: 3, name: "Work out the new value", adds: "A story with a value: the speed is tripled, so the braking distance is multiplied by 9." },
  ],

  draw(r, level) {
    const change = r.int(0, CHANGES.length - 1);
    if (level < 3) {
      const kind: Kind = r.pick(["direct", "inverse"] as const);
      const p = level === 1 ? 1 : r.pick([2, 3] as const);
      return { level, kind, p, change, story: -1, x0: 0, y0: 0 };
    }
    const story = r.int(0, EFFECT_STORIES.length - 1);
    const s = EFFECT_STORIES[story];
    return { level, kind: s[4], p: s[5], change, story, x0: r.pick(s[6]), y0: r.pick(s[7]) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The question type belongs to another level.");
    if ((level === 1) !== (v.p === 1) && level < 3) out.push("Level 1 is y = kx or k/x; level 2 has squares and cubes.");
    const f = factorOf(v), yf = yFactor(v);
    // Stay with numbers Year 10 multiply in their heads: a factor of y up to 1000.
    if (compare(yf, F(1000)) > 0 || compare(yf, F(1, 1000)) < 0) out.push("The change in y is at most 1000 times.");
    if (level < 3 && v.p === 3 && f.n * f.d > 4) out.push("A cube is of 2, 3 or a half.");
    if (level === 3) {
      const s = EFFECT_STORIES[v.story];
      const y1 = mul(F(Math.round(v.y0 * 10), 10), yf);
      const x1 = mul(F(v.x0), f);
      if (!isShort(y1, 2)) out.push("The new value has at most 2 decimal places.");
      if (s[3] === "£" && (compare(y1, F(1)) < 0 || compare(y1, F(40)) > 0)) out.push("A pizza costs £1 to £40.");
      if (s[3] !== "£" && compare(y1, F(1, 10)) < 0) out.push("The new value is at least 0.1.");
      if (compare(y1, F(5000)) > 0) out.push("The new value is believable.");
      if (!isShort(x1, 1) || compare(x1, F(1, 2)) < 0) out.push("The new x is believable (one decimal place at most).");
      if (s[0].includes("workers") && x1.d !== 1) out.push("A number of workers is whole.");
      if (s[0].includes("speed") && compare(x1, F(130)) > 0) out.push("A speed is at most 130 km/h.");
      if (s[0].includes("pizza") && (compare(x1, F(8)) < 0 || compare(x1, F(50)) > 0)) out.push("A pizza is 8 cm to 50 cm across.");
      if (s[0].includes("ball") && compare(x1, F(10)) > 0) out.push("A ball's radius is at most 10 cm.");
    }
    return out;
  },

  answer(v) {
    const yf = yFactor(v);
    if (v.level < 3) return `*y* is ${effectWords(yf)}`;
    const s = EFFECT_STORIES[v.story];
    const y1 = mul(F(Math.round(v.y0 * 10), 10), yf);
    return s[3] === "£" ? `£${moneyCell(y1)}` : `${dec(y1)}${NB}${s[3]}`;
  },

  // A second way, the booklets' "try numbers": take k = 1 and x = 1, work out y before and after the change with the
  // formula itself, then compare.
  check(v) {
    const k = F(1), x1 = F(1), x2 = factorOf(v);
    const y1 = yOf(v.kind, v.p, k, x1), y2 = yOf(v.kind, v.p, k, x2);
    const ratio = div(y2, y1);
    if (v.level < 3) return `*y* is ${effectWords(ratio)}`;
    const s = EFFECT_STORIES[v.story];
    // The story's own formula: k from the pair, then the new x.
    const kk = (v.kind === "direct" ? div : mul)(F(Math.round(v.y0 * 10), 10), colByCounting(F(v.x0), v.p));
    const yNew = yOf(v.kind, v.p, kk, mul(F(v.x0), factorOf(v)));
    return s[3] === "£" ? `£${moneyCell(yNew)}` : `${dec(yNew)}${NB}${s[3]}`;
  },

  key: (v) => `${v.level}|${v.kind}|${v.p}|${v.change}|${v.level === 3 ? `${v.story}|${v.x0}|${v.y0}` : ""}`,
  features: (v) => ({ model: `${v.kind} ${v.p}`, change: CHANGES[v.change][0] }),

  card(v) {
    const words = CHANGES[v.change][0];
    if (v.level < 3) {
      return card([
        t(proportionWords(v.kind, v.p, "y", "x")),
        t(`*x* is ${words}.`),
        t("What happens to *y*?"),
        working(14),
        answerLine(`*y* is ${effectWords(yFactor(v))}`, "", ""),
      ]);
    }
    const s = EFFECT_STORIES[v.story];
    const y0 = F(Math.round(v.y0 * 10), 10);
    // Money prints to 2 decimal places with no space after £: "£2.00", "£20.00".
    const stem = s[0].replace("{X}", String(v.x0)).replace("{Y}", s[3] === "£" ? moneyCell(y0) : dec(y0));
    const y1 = mul(y0, yFactor(v));
    const line = s[3] === "£" ? answerLine(`£${moneyCell(y1)}`, "", "") : answerLine(dec(y1), `${NB}${s[3]}`, "");
    return card([t(stem.replace(/(\d) (km\/h|cm|m|g|lux|days)\b/g, `$1${NB}$2`)), t(s[1].replace("{c}", words)), t(s[2]), working(16), line]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.11-which-model                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

const WHICH = [[D1, I1], [D2, D3, I2]] as const;
export type WhichValues = { level: number; kind: Kind; p: Power; k: number; xs: number[] };
const ALL_MODELS: Model[] = [D1, D2, D3, I1, I2, I3];

export const whichModel: QuestionFamily<WhichValues> = {
  id: "np17.11-which-model",
  version: 1,
  objective: "NP17.11",
  title: "Which proportion model fits a table",
  levels: [
    { level: 1, name: "Direct or inverse", adds: "Try a model on every pair: it fits when every pair gives the same k (y ÷ x, or x × y)." },
    { level: 2, name: "Squares and cubes", adds: "y ÷ x is not the same, so try x² or x³ (or 1 over x²): find the formula that fits every pair." },
  ],

  draw(r, level) {
    const [kind, p] = r.pick(WHICH[level - 1]);
    const k = p === 1 ? r.int(2, 60) : kind === "inverse" ? r.pick([16, 32, 36, 48, 64, 72, 100, 144, 200, 400]) : r.int(2, 9);
    const pool = p === 1 ? [1, 2, 3, 4, 5, 6, 8, 10, 12] : [1, 2, 3, 4, 5, 6, 10];
    const xs = r.shuffle(pool).slice(0, 3).sort((a, b) => a - b);
    return { level, kind, p, k, xs };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level || !WHICH[level - 1].some((m) => sameModel({ kind: v.kind, p: v.p } as Ctx, m))) out.push("The model belongs to another level.");
    if (new Set(v.xs).size !== 3) out.push("Three different x values.");
    for (const x of v.xs) {
      const y = yOf(v.kind, v.p, F(v.k), F(x));
      if (!isShort(y, 2)) out.push("Every y has at most 2 decimal places.");
      if (compare(y, F(2000)) > 0) out.push("Every y is at most 2000.");
    }
    // Exactly one model fits (x = 1 and two values that also fit another model would be ambiguous).
    if (fitting(v).length !== 1) out.push("Exactly one model fits the table.");
    return out;
  },

  answer: (v) => formulaText(v.kind, v.p, F(v.k), "y", "x"),

  // A second way: test every model on every pair (the booklet's table test) and keep the one whose k never changes.
  check(v) {
    const fits = fitting(v);
    if (fits.length !== 1) return "no single model";
    const [m, k] = fits[0];
    return formulaText(m[0], m[1], k, "y", "x");
  },

  key: (v) => `${v.kind}|${v.p}|${v.k}|${v.xs.join(",")}`,
  features: (v) => ({ model: `${v.kind} ${v.p}` }),

  card(v) {
    const ys = v.xs.map((x) => dec(yOf(v.kind, v.p, F(v.k), F(x))));
    const cellOfT = (s: string) => ({ text: s, state: "supplied" as const });
    return card([
      t("*y* is directly or inversely proportional to *x*, *x*² or *x*³. Here is a table of values."),
      { type: "table", rows: [[cellOfT("*x*"), ...v.xs.map((x) => cellOfT(String(x)))], [cellOfT("*y*"), ...ys.map(cellOfT)]] } as unknown as Item,
      t("Find a formula for *y* in terms of *x*."),
      working(18),
      answerLine(formulaRhs(v.kind, v.p, F(v.k), "x"), "", "*y* ="),
    ]);
  },
};

/** Every model (with its k) that every pair of the table fits. */
function fitting(v: WhichValues): [Model, Fraction][] {
  const ys = v.xs.map((x) => readDec(dec(yOf(v.kind, v.p, F(v.k), F(x)))));
  const out: [Model, Fraction][] = [];
  for (const m of ALL_MODELS) {
    const ks = v.xs.map((x, i) => (m[0] === "direct" ? div(ys[i], colByCounting(F(x), m[1])) : mul(ys[i], colByCounting(F(x), m[1]))));
    if (ks.every((k) => compare(k, ks[0]) === 0)) out.push([m, ks[0]]);
  }
  return out;
}

export const NP17_PROPORTION_EQUATIONS: QuestionFamily<never>[] = [
  directFormula, directContext, powerFormula, powerContext, inverseFormula, inverseContext, inversePowerFormula, inversePowerContext, chooseModel, changeEffect, whichModel,
] as unknown as QuestionFamily<never>[];
