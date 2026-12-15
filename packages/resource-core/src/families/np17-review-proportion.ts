/**
 * Question families for NP17.04 to NP17.06 (Year 10, review of NP15 proportional reasoning), as the NP17.04, NP17.05
 * and NP17.06 booklets ask them. Method (Hanley scheme): a ratio table with two headed columns, the multiplier or
 * divisor beside the arrow; inverse proportion by "x × y is the same for every point" (never k: NP17.09 is later).
 * Graphs are drawn by the graph tool (1 cm squares, 5 mm fine grid, origin O; the inverse curve is its reciprocal
 * function). Numbers are believable: pay £9 to £18 an hour, real shop prices, recipe amounts a kitchen uses.
 *
 * - np17.04-direct-graph: read a point on a straight line through O, then scale beyond the graph (and backwards).
 * - np17.04-inverse-graph: read a point on the curve, x × y the same, then a value off the grid lines (and backwards).
 * - np17.04-proportion-table: a missing value when y is directly or inversely proportional to x, from one pair.
 * - np17.05-scale-rate: rates of pay, costs of items and recipes through 1 (and backwards).
 * - np17.05-best-buy: which pack is better value for money, by unit price.
 * - np17.06-ratio-total: angles of a triangle or quadrilateral, and a rectangle's perimeter, in a ratio.
 * - np17.06-similar-sides: a missing length of a similar shape from a ratio or a pair of matching sides.
 */
import type { QuestionFamily } from "../engine/family";
import { compare, div, frac, mul, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { answerLine, card, num, working } from "./gm8-helpers";
import { axis, cell, dec, graph, h, isShort, money, NB, price, step, t, table, withHelp } from "./np17-review-helpers";

type Item = Card["items"][number];
const F = (n: number, d = 1) => frac(n, d);
const unitOne = F(1);

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.04-direct-graph                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

// [stem, x title, y title, x unit word, y kind, lowest and highest rate (y per x), most x asked, forwards ask, backwards ask]
const DIRECT = [
  ["Amy is paid the same amount for each hour she works. The graph shows her pay.", "Time (hours)", "Pay (£)", "hours", "£", 9, 18, 40, "Work out Amy’s pay for {X} hours.", "Work out how many hours Amy works to earn £{Y}."],
  ["The graph shows the cost of cheese.", "Mass (kg)", "Cost (£)", "kg", "£", 4, 16, 30, "Work out the cost of {X} kg of cheese.", "Work out the mass of cheese that costs £{Y}."],
  ["The graph can be used to change between miles and kilometres.", "Miles", "Kilometres", "miles", "km", 1.6, 1.6, 300, "Use the graph to change {X} miles to kilometres.", "Use the graph to change {Y} km to miles."],
  ["Water flows into a tank at a constant rate. The graph shows the volume of water in the tank.", "Time (minutes)", "Volume (litres)", "minutes", "litres", 2, 20, 120, "Work out the volume of water in the tank after {X} minutes.", "Work out how many minutes it takes to fill the tank with {Y} litres."],
  ["A shop sells rope by the metre. The graph shows the cost of rope.", "Length (m)", "Cost (£)", "m", "£", 1, 5, 50, "Work out the cost of {X} m of rope.", "Work out the length of rope that costs £{Y}."],
] as const;
const X_PER = [1, 2, 5, 10, 20] as const;
const Y_PER = [1, 2, 4, 5, 10, 20, 25, 40, 50, 100] as const;

export type DirectValues = {
  backwards: boolean;
  ctx: number;
  xPer: number; yPer: number; ySquares: number;
  /** The perfect point the line goes through, in squares. */
  kx: number; ky: number;
  /** How many times the point the asked value is. */
  m: number;
};
const rateOf = (v: DirectValues) => F(v.ky * v.yPer, v.kx * v.xPer);
const yUnit = (ctx: number, f: Fraction) => (DIRECT[ctx][4] === "£" ? money(f.n * 100 / f.d) : `${dec(f)} ${DIRECT[ctx][4]}`);
const xUnit = (ctx: number, f: Fraction) => `${dec(f)} ${DIRECT[ctx][3]}`;

export const directGraph: QuestionFamily<DirectValues> = withHelp({
  id: "np17.04-direct-graph",
  version: 1,
  objective: "NP17.04",
  title: "Use a direct proportion graph",
  levels: [
    { level: 1, name: "Beyond the graph", adds: "Read a point where the line crosses grid lines, then scale it in a ratio table to a value past the end of the graph." },
    { level: 2, name: "Work backwards", adds: "The value given is on the up axis: read a point, then scale to find the value along." },
  ],

  draw(r, level) {
    // Every axis scale and grid point whose line suits the context, then one of them (so miles to km, with its one
    // rate, comes up as often as the others).
    const ctx = r.int(0, DIRECT.length - 1);
    const options: DirectValues[] = [];
    for (const xPer of X_PER) for (const yPer of Y_PER) for (let ySquares = 3; ySquares <= 5; ySquares++)
      for (let kx = 1; kx <= 4; kx++) for (let ky = 1; ky <= ySquares; ky++) {
        const v = { backwards: level === 2, ctx, xPer, yPer, ySquares, kx, ky, m: 2 };
        if (!directGraph.problems(v, level).some((p) => !/past the end|asked for is believable|answer is believable/.test(p))) options.push(v);
      }
    if (!options.length) return null;
    return { ...r.pick(options), m: r.int(2, 12) };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , , , , lo, hi, most] = DIRECT[v.ctx];
    if (v.backwards !== (level === 2)) out.push("The question type belongs to another level.");
    const rate = rateOf(v);
    if (compare(rate, F(Math.round(lo * 10), 10)) < 0 || compare(rate, F(Math.round(hi * 10), 10)) > 0) out.push("The rate is believable for the context.");
    if (DIRECT[v.ctx][4] === "£" && !isShort(rate, 2)) out.push("The price or pay for 1 is whole pence.");
    // The line must cross the grid well: it leaves through the top edge or the right edge, past half way up.
    const xMax = 4 * v.xPer, yMax = v.ySquares * v.yPer;
    const yAtEnd = mul(rate, F(xMax));
    if (compare(yAtEnd, F(yMax, 2)) < 0) out.push("The line rises at least half way up the grid.");
    // (Miles to km has one rate, 1.6, which square grids draw steeply: it may leave the top by half way along.)
    if (compare(yAtEnd, DIRECT[v.ctx][4] === "km" ? F(yMax * 2) : F(yMax * 7, 5)) > 0) out.push("The line does not leave the grid too early.");
    // The point read is the first grid crossing the line makes, so pupils read that one (kx and ky share no factor).
    const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
    if (g(v.kx, v.ky) !== 1) out.push("The point is the first grid crossing on the line.");
    const X = v.m * v.kx * v.xPer, Y = v.m * v.ky * v.yPer;
    if (X <= xMax || (v.backwards && Y <= yMax)) out.push("The value asked for is past the end of the graph.");
    if (X > most) out.push("The value asked for is believable.");
    if (Y > 5000) out.push("The answer is believable.");
    return out;
  },

  answer: (v) => (v.backwards ? xUnit(v.ctx, F(v.m * v.kx * v.xPer)) : yUnit(v.ctx, F(v.m * v.ky * v.yPer))),

  // A second way: the value for 1 (the rate), then × the amount (or ÷ the rate, backwards).
  check(v) {
    const rate = rateOf(v);
    return v.backwards ? xUnit(v.ctx, div(F(v.m * v.ky * v.yPer), rate)) : yUnit(v.ctx, mul(rate, F(v.m * v.kx * v.xPer)));
  },

  key: (v) => `${v.backwards ? "x" : "y"}|${v.xPer}|${v.yPer}|${v.ySquares}|${v.kx}|${v.ky}|${v.m}|${DIRECT[v.ctx][4]}`,
  features: (v) => ({ context: DIRECT[v.ctx][3], backwards: v.backwards ? "backwards" : "forwards" }),

  card(v) {
    const [stem, xt, yt, xw, yk] = DIRECT[v.ctx];
    const px = v.kx * v.xPer, py = v.ky * v.yPer, X = v.m * px, Y = v.m * py;
    const g = graph({
      axes: { x: axis(4, v.xPer, xt), y: axis(v.ySquares, v.yPer, yt, true) },
      objects: [{ kind: "line", start: { x: 0, y: 0 }, end: { x: px, y: py } }],
      grid: "5mm", originLabel: "O",
    });
    // Table headings are the units: words start with a capital (Hours, Litres), unit symbols stay as they are (kg, m, £).
    const head = (s: string) => s.replace(/^.*\((.*)\)$/, "$1").replace(/^Kilometres$/, "km").replace(/^(hours|minutes|litres)$/, (w) => w[0].toUpperCase() + w.slice(1));
    const xh = head(xt), yh = head(yt);
    const yWord = yk === "£" ? "" : ` ${yk}`;
    const ask = (v.backwards ? DIRECT[v.ctx][9] : DIRECT[v.ctx][8]).replace("{X}", num(X)).replace("{Y}", num(Y));
    const rows = v.backwards ? [[h(String(px)), h(String(py))], [h(String(X)), String(Y)]] : [[h(String(px)), h(String(py))], [String(X), h(String(Y))]];
    return card([
      t(stem), t(ask), g,
      table([xh, yh], rows, [h(`× ${v.m}`)]),
      v.backwards ? answerLine(num(X), ` ${xw}`, "") : answerLine(num(Y), yWord, yk === "£" ? "£" : ""),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.04-inverse-graph                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// [stem, x title, y title, x counts (whole numbers only), product range, ask forwards, ask backwards, y unit]
export const INVERSE = [
  ["The graph shows the number of days a job takes for different numbers of workers.", "Workers", "Days", true, 12, 60, "Work out how many days {x} workers take.", "Work out how many workers are needed to do the job in {y} days.", "days", "workers"],
  ["The time a journey takes is inversely proportional to the speed.", "Speed (km/h)", "Time (hours)", false, 30, 240, "Work out the time the journey takes at {x} km/h.", "Work out the speed needed to make the journey in {y} hours.", "hours", "km/h"],
  ["A group of friends share the cost of a minibus equally.", "People", "Cost each (£)", true, 60, 300, "Work out the cost for each person when {x} people go.", "Work out how many people go when the cost for each person is £{y}.", "£", "people"],
  ["The graph shows the time it takes to fill a pool with different numbers of hoses.", "Hoses", "Time (hours)", true, 6, 48, "Work out how long {x} hoses take.", "Work out how many hoses fill the pool in {y} hours.", "hours", "hoses"],
] as const;

/** The most workers, people, hoses or km/h a question ever uses (review, 10 Dec 2026). */
export const INVERSE_MOST: Record<string, number> = { workers: 30, people: 16, hoses: 12, "km/h": 130 };
export type InverseValues = { backwards: boolean; ctx: number; xPer: number; yPer: number; kx: number; ky: number; /** the value given (x forwards, y backwards) */ g: number };
const productOf = (v: InverseValues) => v.kx * v.xPer * v.ky * v.yPer;

export const inverseGraph: QuestionFamily<InverseValues> = {
  id: "np17.04-inverse-graph",
  version: 1,
  objective: "NP17.04",
  title: "Use an inverse proportion graph",
  levels: [
    { level: 1, name: "Between the grid lines", adds: "Read a point on the curve, multiply x × y, then divide by the value given: the answer is not on a grid line." },
    { level: 2, name: "Work backwards", adds: "The value given is on the up axis and the answer is past the end of the graph: x × y, then divide." },
  ],

  draw(r, level) {
    const ctx = r.int(0, INVERSE.length - 1);
    const xPer = r.pick([1, 2, 3, 4, 5, 10, 20]), yPer = r.pick([1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 50]);
    const kx = r.int(1, 4), ky = r.int(1, 4);
    const base = { backwards: level === 2, ctx, xPer, yPer, kx, ky, g: 0 };
    const k = kx * xPer * ky * yPer;
    const most = level === 1 ? 4 * xPer : Math.min(200, k);
    const gs: number[] = [];
    for (let g = 1; g <= most; g++) if (!inverseGraph.problems({ ...base, g }, level).length) gs.push(g);
    if (!gs.length) return null;
    const g = r.pick(gs);
    return { backwards: level === 2, ctx, xPer, yPer, kx, ky, g };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , , counts, lo, hi] = INVERSE[v.ctx];
    if (v.backwards !== (level === 2)) out.push("The question type belongs to another level.");
    const k = productOf(v);
    if (k < lo || k > hi) out.push("The product is believable for the context.");
    const xMax = 4 * v.xPer, yMax = 4 * v.yPer;
    // The curve fills the grid: it enters through the top edge in the first square and leaves through the right edge.
    if (k / yMax > v.xPer || k / yMax < v.xPer / 4) out.push("The curve enters through the top edge in the first square.");
    if (k / xMax > yMax / 2 || k / xMax < v.yPer / 2) out.push("The curve leaves through the right edge, low down but above the axis.");
    const ans = div(F(k), F(v.g));
    const isMoney = INVERSE[v.ctx][8] === "£";
    if (!v.backwards) {
      if (v.g <= k / yMax || v.g > xMax) out.push("The value given is on the drawn part of the curve.");
      if (!isShort(ans, isMoney ? 2 : 1)) out.push(isMoney ? "The answer is whole pence." : "The answer has at most 1 decimal place.");
      if (isShort(div(ans, F(v.yPer, 2)), 0)) out.push("The answer is not on a grid line, so it cannot just be read off.");
      if (v.g === v.kx * v.xPer) out.push("The value given is not the point read.");
    } else {
      if (ans.d !== 1 && counts) out.push("A number of workers, people or hoses is whole.");
      if (!isShort(ans, 1)) out.push("The answer has at most 1 decimal place.");
      if (compare(ans, F(xMax)) <= 0) out.push("The answer is past the end of the graph.");
      if (isMoney && v.g < 5) out.push("A share of the cost is at least £5.");
    }
    // Believable counts at both levels: a minibus seats at most 16, a job takes at most 30 workers, a pool at most 12
    // hoses, nobody drives over 130 km/h. That holds for the x axis drawn, the value given and the answer.
    const most = INVERSE_MOST[INVERSE[v.ctx][9]];
    const xAsked = v.backwards ? ans : F(v.g);
    if (xMax > most || compare(xAsked, F(most)) > 0) out.push("The numbers along are believable for the context.");
    if (counts && !v.backwards && !Number.isInteger(v.g)) out.push("A count is whole.");
    if (INVERSE[v.ctx][9] === "km/h" && (v.backwards ? compare(ans, F(130)) > 0 : v.g < 10)) out.push("The speed is believable.");
    // A journey graph shows real road speeds (10 km/h or more a square) and at most 8 hours; a minibus carries 2 or more a square.
    if (INVERSE[v.ctx][9] === "km/h" && (v.xPer < 10 || yMax > 8)) out.push("The journey graph has believable speeds and times.");
    if (INVERSE[v.ctx][9] === "people" && v.xPer < 2) out.push("The minibus graph goes up to at least 8 people.");
    return out;
  },

  answer(v) {
    const ans = div(F(productOf(v)), F(v.g));
    const [, , , , , , , , yu, xu] = INVERSE[v.ctx];
    if (v.backwards) return `${dec(ans)} ${xu}`;
    return yu === "£" ? money(ans.n * 100 / ans.d) : `${dec(ans)} ${yu}`;
  },

  // A second way: scale from the point read (inverse: as x is multiplied, y is divided by the same number).
  check(v) {
    const px = F(v.kx * v.xPer), py = F(v.ky * v.yPer);
    const [, , , , , , , , yu, xu] = INVERSE[v.ctx];
    if (v.backwards) return `${dec(mul(px, div(py, F(v.g))))} ${xu}`;
    const y = mul(py, div(px, F(v.g)));
    return yu === "£" ? money(y.n * 100 / y.d) : `${dec(y)} ${yu}`;
  },

  key: (v) => `${v.backwards ? "x" : "y"}|${v.xPer}|${v.yPer}|${productOf(v)}|${v.g}`,
  features: (v) => ({ context: INVERSE[v.ctx][1], backwards: v.backwards ? "backwards" : "forwards" }),

  card(v) {
    const [stem, xt, yt, , , , fwd, back, yu, xu] = INVERSE[v.ctx];
    const k = productOf(v), yMax = 4 * v.yPer;
    const from = Math.ceil((k / yMax) * 100) / 100;
    const g = graph({
      axes: { x: axis(4, v.xPer, xt), y: axis(4, v.yPer, yt, true) },
      objects: [{ kind: "function", equation: { family: "reciprocal", k }, from }],
      grid: "5mm", originLabel: "O",
    });
    const ask = (v.backwards ? back.replace("{y}", String(v.g)) : fwd.replace("{x}", String(v.g))).replace(/\b1 hours\b/, "1 hour").replace(/\b1 days\b/, "1 day");
    const ans = div(F(k), F(v.g));
    const line = v.backwards
      ? answerLine(dec(ans), ` ${xu}`, "")
      : yu === "£" ? answerLine(money(ans.n * 100 / ans.d).slice(1), "", "£") : answerLine(dec(ans), ` ${yu}`, "");
    return card([t(stem), t(ask), g, working(14), line]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.04-proportion-table                                                                                     */
/* ------------------------------------------------------------------------------------------------------------ */

export type TableValues = { kind: "direct" | "inverse"; findX: boolean; x0: number; y0: number; /** the other value given */ g: number };
const TABLE_LEVELS = [["direct", false], ["direct", true], ["inverse", false], ["inverse", true]] as const;
function tableAnswer(v: TableValues): Fraction {
  if (v.kind === "direct") return v.findX ? mul(F(v.g), F(v.x0, v.y0)) : mul(F(v.g), F(v.y0, v.x0));
  return div(F(v.x0 * v.y0), F(v.g));
}

export const proportionTable: QuestionFamily<TableValues> = withHelp({
  id: "np17.04-proportion-table",
  version: 1,
  objective: "NP17.04",
  title: "Missing values in direct and inverse proportion",
  levels: [
    { level: 1, name: "Direct: find y", adds: "y is directly proportional to x: a ratio table x | y from the pair given." },
    { level: 2, name: "Direct: find x", adds: "Backwards: the y value is given, scale the y column to find x." },
    { level: 3, name: "Inverse: find y", adds: "y is inversely proportional to x: x × y is the same, so divide by the new x." },
    { level: 4, name: "Inverse: find x", adds: "Backwards: x × y is the same, so divide by the new y." },
  ],

  draw(r, level) {
    const [kind, findX] = TABLE_LEVELS[level - 1];
    return { kind, findX, x0: r.int(2, 12), y0: r.int(2, 30), g: r.int(2, 60) };
  },

  problems(v, level) {
    const out: string[] = [];
    const [kind, findX] = TABLE_LEVELS[level - 1];
    if (v.kind !== kind || v.findX !== findX) out.push("The question type belongs to another level.");
    const a = tableAnswer(v);
    if (!isShort(a, 1)) out.push("The answer has at most 1 decimal place.");
    if (v.g === (v.findX ? v.y0 : v.x0)) out.push("The value given differs from the pair.");
    if (v.x0 === v.y0) out.push("x and y differ in the pair given.");
    if (compare(a, F(1)) === 0 || compare(a, F(200)) > 0 || compare(a, F(1, 2)) < 0) out.push("The answer is between 0.5 and 200, and not 1.");
    // The ratio table never multiplies or divides by 1, and the scale factor is a short decimal.
    if (v.kind === "direct") {
      const m = F(v.g, v.findX ? v.y0 : v.x0);
      // A multiplier a pupil can see: whole (× 7), a whole divisor (÷ 5), or one decimal place below 10 (× 2.5).
      if (!(m.d === 1 || m.n === 1 || (isShort(m, 1) && m.n < 10 * m.d))) out.push("The scale factor is a whole number, a whole divisor or a simple decimal.");
    }
    if (v.kind === "inverse" && v.x0 * v.y0 > 240) out.push("x × y stays a number Year 10 can divide.");
    return out;
  },

  answer: (v) => dec(tableAnswer(v)),

  // A second way: direct through the value for 1 (y for x = 1); inverse by scaling from the pair (x × m, y ÷ m).
  check(v) {
    if (v.kind === "direct") {
      const perX = F(v.y0, v.x0);
      return dec(v.findX ? div(F(v.g), perX) : mul(perX, F(v.g)));
    }
    return v.findX ? dec(mul(F(v.x0), F(v.y0, v.g))) : dec(mul(F(v.y0), F(v.x0, v.g)));
  },

  key: (v) => `${v.kind}|${v.findX ? "x" : "y"}|${v.x0}|${v.y0}|${v.g}`,
  features: (v) => ({ kind: v.kind, find: v.findX ? "x" : "y", whole: tableAnswer(v).d === 1 ? "whole" : "decimal" }),

  card(v) {
    const a = tableAnswer(v);
    const want = v.findX ? "*x*" : "*y*";
    const given = v.findX ? `*y*${NB}=${NB}${v.g}` : `*x*${NB}=${NB}${v.g}`;
    const items: Item[] = [
      t(`*y* is ${v.kind === "direct" ? "directly" : "inversely"} proportional to *x*.`),
      t(`When *x*${NB}=${NB}${v.x0}, *y*${NB}=${NB}${v.y0}.`),
      t(`Work out the value of ${want} when ${given}.`),
    ];
    if (v.kind === "direct") {
      const from = v.findX ? F(v.y0) : F(v.x0), to = F(v.g);
      const rows = v.findX ? [[String(v.x0), String(v.y0)], [h(cell(a)), String(v.g)]] : [[String(v.x0), String(v.y0)], [String(v.g), h(cell(a))]];
      const tbl = table(["x", "y"], rows, [h(step(from, to))]) as unknown as { diagram: { spec: { headings: { italic: boolean }[] } } };
      for (const hd of tbl.diagram.spec.headings) hd.italic = true;
      items.push(tbl as unknown as Item, working(8));
    } else items.push(working(14));
    items.push(answerLine(dec(a), "", `${want}${NB}=`));
    return card(items);
  },
}, false); // levels 3 and 4 are x | y tables, which keep their lesson layout: no starter form

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.05-scale-rate                                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

const NAMES = ["Mia", "Ali", "Beth", "Kai", "Noor", "Sam", "Ella", "Omar"] as const;
const SHE = new Set(["Mia", "Beth", "Noor", "Ella"]);
// [plural, heading, price range for one in pence]
const ITEMS = [["pens", "Pens", 30, 150], ["notebooks", "Notebooks", 100, 350], ["cinema tickets", "Tickets", 500, 1500], ["cans of drink", "Cans", 45, 120], ["bread rolls", "Rolls", 20, 60], ["bus tickets", "Tickets", 150, 450], ["metres of ribbon", "Metres", 40, 200]] as const;
// [ingredient, unit, amount for one person: lowest and highest]
export const INGREDIENTS = [["flour", "g", 25, 100], ["butter", "g", 10, 50], ["sugar", "g", 10, 40], ["milk", "ml", 25, 150], ["oats", "g", 20, 60], ["rice", "g", 50, 90], ["pasta", "g", 75, 125], ["stock", "ml", 100, 250]] as const;

export type RateValues = {
  mode: "pay" | "items" | "recipe" | "hours" | "people";
  who: number; thing: number;
  /** pay and items: pence for one (hour or item); recipe: amount for `a` people */
  rate: number;
  /** the amount given (hours, items, people) */
  a: number;
  /** the amount asked about (levels 1 to 3), or the total given (level 4) */
  b: number;
};
const totalFor = (v: RateValues, n: number) => v.rate * n; // pence

export const scaleRate: QuestionFamily<RateValues> = withHelp({
  id: "np17.05-scale-rate",
  version: 1,
  objective: "NP17.05",
  title: "Rates of pay, costs and recipes",
  levels: [
    { level: 1, name: "Rates of pay", adds: "Pay for some hours given: scale to 1 hour, then to the hours asked." },
    { level: 2, name: "Costs of items", adds: "The cost of some items: scale to 1 item, then to the number asked (pence when the pounds are not whole)." },
    { level: 3, name: "Recipes", adds: "A recipe for some people: scale to 1 person, then to the number of people asked." },
    { level: 4, name: "Work backwards", adds: "The total is given: find how many hours were worked, or how many people a recipe feeds." },
  ],

  draw(r, level) {
    const who = r.int(0, NAMES.length - 1);
    if (level === 1) return { mode: "pay", who, thing: 0, rate: 10 * r.int(90, 180), a: r.int(2, 10), b: r.int(2, 40) };
    if (level === 2) {
      const thing = r.int(0, ITEMS.length - 1);
      const [, , lo, hi] = ITEMS[thing];
      return { mode: "items", who, thing, rate: 5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)), a: r.int(2, 10), b: r.int(2, 20) };
    }
    if (level === 3) {
      const thing = r.int(0, INGREDIENTS.length - 1);
      const [, , lo, hi] = INGREDIENTS[thing];
      const a = r.pick([2, 3, 4, 5, 6, 8, 10, 12]);
      return { mode: "recipe", who, thing, rate: 5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)) * a, a, b: r.int(2, 30) };
    }
    if (r.chance(0.5)) {
      const rate = 10 * r.int(90, 180), hours = r.int(3, 40);
      return { mode: "hours", who, thing: 0, rate, a: hours, b: rate * hours };
    }
    const thing = r.int(0, INGREDIENTS.length - 1);
    const [, , lo, hi] = INGREDIENTS[thing];
    const a = r.pick([2, 3, 4, 5, 6, 8, 10, 12]);
    return { mode: "people", who, thing, rate: 5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)) * a, a, b: r.int(2, 40) };
  },

  problems(v, level) {
    const out: string[] = [];
    const want = [["pay"], ["items"], ["recipe"], ["hours", "people"]][level - 1];
    if (!want.includes(v.mode)) out.push("The question type belongs to another level.");
    if (v.a === v.b) out.push("The amount asked about differs from the amount given.");
    if (v.mode === "pay" || v.mode === "hours") {
      if (v.rate < 900 || v.rate > 1800) out.push("Pay is £9 to £18 an hour.");
      if (v.mode === "pay" && v.b > 40) out.push("At most 40 hours.");
    }
    if (v.mode === "items") {
      const [, , lo, hi] = ITEMS[v.thing];
      if (v.rate < lo || v.rate > hi) out.push("The price of one item is believable.");
    }
    if (v.mode === "recipe" || v.mode === "people") {
      const [, , lo, hi] = INGREDIENTS[v.thing];
      const per = F(v.rate, v.a);
      if (compare(per, F(lo)) < 0 || compare(per, F(hi)) > 0) out.push("The amount for one person is believable for the ingredient.");
      if (v.mode === "recipe" && mul(per, F(v.b)).d !== 1) out.push("The amount asked for is a whole number.");
      if (v.mode === "people") {
        const total = mul(per, F(v.b));
        if (total.d !== 1 || total.n % 5 !== 0) out.push("The amount given is a whole number of 5s.");
      }
      if (!isShort(per, 1)) out.push("The amount for one person has at most 1 decimal place.");
      if (v.rate % 5 !== 0) out.push("The recipe amount is a whole number of 5s.");
    }
    return out;
  },

  answer(v) {
    if (v.mode === "pay" || v.mode === "items") return money(totalFor(v, v.b), v.mode === "items");
    if (v.mode === "hours") return `${v.a} hours`;
    if (v.mode === "recipe") return `${dec(mul(F(v.rate, v.a), F(v.b)))} ${INGREDIENTS[v.thing][1]}`;
    return `${v.b} people`;
  },

  // A second way: scale straight from the amount given by the multiplier b ÷ a (no row with 1), or for level 4,
  // count up in the amount for one until the total is reached.
  check(v) {
    if (v.mode === "pay" || v.mode === "items") {
      const p = mul(F(v.rate * v.a), F(v.b, v.a));
      return p.d === 1 ? money(p.n, v.mode === "items") : "not whole";
    }
    if (v.mode === "recipe") return `${dec(mul(F(v.rate), F(v.b, v.a)))} ${INGREDIENTS[v.thing][1]}`;
    if (v.mode === "hours") {
      let n = 0;
      while ((n + 1) * v.rate <= v.b) n++;
      return n * v.rate === v.b ? `${n} hours` : "not whole";
    }
    const total = mul(F(v.rate, v.a), F(v.b));
    return `${dec(div(mul(total, F(v.a)), F(v.rate)))} people`;
  },

  key: (v) => `${v.mode}|${v.rate}|${v.a}|${v.b}`,
  features: (v) => ({ mode: v.mode, pence: v.mode === "pay" || v.mode === "items" || v.mode === "hours" ? (v.rate % 100 ? "pence" : "whole pounds") : "none" }),

  card(v) {
    const name = NAMES[v.who], she = SHE.has(name) ? "she" : "he";
    if (v.mode === "pay" || v.mode === "items" || v.mode === "hours") {
      // £ cells when every amount is whole pounds; pence otherwise (the ratio table drops trailing zeros).
      const pence = v.mode === "hours" ? v.rate % 100 !== 0 || v.b % 100 !== 0 : [v.rate, totalFor(v, v.a), totalFor(v, v.b)].some((p) => p % 100 !== 0);
      const m = (p: number) => (pence ? String(p) : String(p / 100));
      const head = pence ? "Pence" : "£";
      if (v.mode === "hours")
        return card([
          t(`${name} is paid ${money(v.rate)} an hour. One week ${she} is paid ${money(v.b)}. Work out how many hours ${she} worked.`),
          working(8),
          table(["Hours", head], [["1", m(v.rate)], [h(String(v.a)), m(v.b)]], [h(step(unitOne, F(v.a)))]),
          answerLine(String(v.a), " hours", ""),
        ]);
      const [what, heading] = v.mode === "pay" ? ["hours", "Hours"] : [ITEMS[v.thing][0], ITEMS[v.thing][1]];
      const stem = v.mode === "pay"
        ? `${name} is paid ${money(totalFor(v, v.a))} for ${v.a} hours of work. ${she === "she" ? "She" : "He"} is paid the same amount for each hour. Work out how much ${she} is paid for ${v.b} hours.`
        : `${v.a} ${what} cost ${money(totalFor(v, v.a), true)}. Work out the cost of ${v.b} ${what}.`;
      return card([
        t(stem), working(8),
        table([heading, head], [[String(v.a), m(totalFor(v, v.a))], ["1", h(m(v.rate))], [String(v.b), h(m(totalFor(v, v.b)))]], [h(step(F(v.a), unitOne)), h(step(unitOne, F(v.b)))]),
        totalFor(v, v.b) < 100 && v.mode === "items" ? answerLine(String(totalFor(v, v.b)), "p", "") : answerLine(money(totalFor(v, v.b)).slice(1), "", "£"),
      ]);
    }
    const [ing, unit] = INGREDIENTS[v.thing];
    const per = F(v.rate, v.a);
    if (v.mode === "recipe") {
      const ans = mul(per, F(v.b));
      return card([
        t(`A recipe for ${v.a} people uses ${v.rate} ${unit} of ${ing}. Work out how much ${ing} is needed for ${v.b} people.`),
        working(8),
        table(["People", unit], [[String(v.a), String(v.rate)], ["1", h(cell(per))], [String(v.b), h(cell(ans))]], [h(step(F(v.a), unitOne)), h(step(unitOne, F(v.b)))]),
        answerLine(dec(ans), ` ${unit}`, ""),
      ]);
    }
    const total = mul(per, F(v.b));
    return card([
      t(`A recipe for ${v.a} people uses ${v.rate} ${unit} of ${ing}. ${name} has ${dec(total)} ${unit} of ${ing}. Work out how many people ${she} can make the recipe for.`),
      working(8),
      table(["People", unit], [[String(v.a), String(v.rate)], ["1", h(cell(per))], [h(String(v.b)), cell(total)]], [h(step(F(v.a), unitOne)), h(step(unitOne, F(v.b)))]),
      answerLine(String(v.b), " people", ""),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.05-best-buy                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

// [product, how a pack is counted, heading, sizes (items, or g / ml), lowest and highest pence for one item or 1 kg / litre]
const PRODUCTS = [
  ["cans of cola", "count", "Cans", [4, 6, 8, 10, 12, 24], 40, 120],
  ["yoghurts", "count", "Yoghurts", [2, 4, 6, 8, 12], 25, 80],
  ["bread rolls", "count", "Rolls", [4, 6, 8, 10, 12], 15, 50],
  ["batteries", "count", "Batteries", [2, 4, 6, 8, 12, 16, 20], 40, 150],
  ["eggs", "count", "Eggs", [6, 10, 12, 15, 18, 30], 15, 40],
  ["rice", "g", "g", [250, 500, 750, 1000, 1500, 2000], 150, 400],
  ["pasta", "g", "g", [250, 400, 500, 750, 1000], 100, 300],
  ["cereal", "g", "g", [250, 375, 500, 750, 1000], 300, 800],
  ["orange juice", "ml", "ml", [250, 500, 750, 1000, 1500, 2000], 80, 250],
  ["milk", "ml", "ml", [500, 1000, 2000, 4000], 60, 160],
] as const;

export type BuyValues = { mode: "count" | "mass" | "units"; product: number; a1: number; p1: number; a2: number; p2: number };
const BUY_MODES = ["count", "mass", "units"] as const;
/** The amount the unit prices are compared for: 1 item, or 100 g (100 ml). */
const per = (v: BuyValues) => (PRODUCTS[v.product][1] === "count" ? 1 : 100);
const unitPrice = (v: BuyValues, a: number, p: number) => mul(F(p, a), F(per(v)));
const packText = (v: BuyValues, a: number) => {
  const [name, kind] = PRODUCTS[v.product];
  if (kind === "count") return `${a} ${name}`;
  const big = v.mode === "units" && a >= 1000;
  const unit = kind === "g" ? (big ? "kg" : "g") : big ? "litres" : "ml";
  return `${big ? dec(F(a, 1000)) : a} ${unit === "litres" && a === 1000 ? "litre" : unit} of ${name}`;
};

export const bestBuy: QuestionFamily<BuyValues> = {
  id: "np17.05-best-buy",
  version: 1,
  objective: "NP17.05",
  title: "Best buy",
  levels: [
    { level: 1, name: "Packs of items", adds: "Scale each pack to 1 item: the lower price for 1 is the better value." },
    { level: 2, name: "Masses and volumes", adds: "Scale each pack to the same amount (100 g or 100 ml) before comparing." },
    { level: 3, name: "Different units", adds: "One pack is in kg or litres: change it to g or ml first, then compare 100 g (100 ml)." },
  ],

  draw(r, level) {
    const mode = BUY_MODES[level - 1];
    const options = PRODUCTS.map((p, i) => [p, i] as const).filter(([p]) => (mode === "count" ? p[1] === "count" : p[1] !== "count"));
    const [p, product] = r.pick(options);
    // Level 2: both packs under 1000 (g or ml). Level 3: one pack of 1000 or more, printed in kg or litres.
    const small = p[3].filter((a) => a < 1000), big = p[3].filter((a) => a >= 1000);
    if ((mode === "mass" && small.length < 2) || (mode === "units" && (!small.length || !big.length))) return null;
    const sizes = (mode === "count" ? r.shuffle(p[3]).slice(0, 2) : mode === "mass" ? r.shuffle(small).slice(0, 2) : [r.pick(small), r.pick(big)]).sort((x, y) => x - y);
    const [a1, a2] = r.chance(0.5) ? sizes : [sizes[1], sizes[0]];
    const [, kind, , , lo, hi] = p;
    const scale = kind === "count" ? 1 : 1000;
    const pick = (a: number) => 5 * Math.round((r.int(lo, hi) * a) / scale / 5);
    return { mode, product, a1, p1: pick(a1), a2, p2: pick(a2) };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, kind, , sizes, lo, hi] = PRODUCTS[v.product];
    if (v.mode !== BUY_MODES[level - 1]) out.push("The question type belongs to another level.");
    if ((v.mode === "count") !== (kind === "count")) out.push("The product suits the level.");
    if (!(sizes as readonly number[]).includes(v.a1) || !(sizes as readonly number[]).includes(v.a2) || v.a1 === v.a2) out.push("Two different real pack sizes.");
    if (v.mode === "units" && !(v.a1 >= 1000 ? v.a2 < 1000 : v.a2 >= 1000)) out.push("Exactly one pack is in kg or litres.");
    if (v.mode === "mass" && (v.a1 >= 1000 || v.a2 >= 1000)) out.push("Level 2 packs are both under 1000 g (ml), printed in g (ml).");
    const scale = kind === "count" ? 1 : 1000;
    for (const [a, p] of [[v.a1, v.p1], [v.a2, v.p2]]) {
      const one = F(p * scale, a);
      if (compare(one, F(lo)) < 0 || compare(one, F(hi)) > 0) out.push("Each price is believable for the product.");
      if (p < 20 || p % 5) out.push("Prices are at least 20p, in 5p steps.");
    }
    const u1 = unitPrice(v, v.a1, v.p1), u2 = unitPrice(v, v.a2, v.p2);
    if (!isShort(u1, 1) || !isShort(u2, 1)) out.push("Each unit price has at most 1 decimal place of a penny.");
    const diff = Math.abs(u1.n / u1.d - u2.n / u2.d) / Math.min(u1.n / u1.d, u2.n / u2.d);
    if (diff < 0.02) out.push("The unit prices differ by at least 2%, so there is a clear better buy.");
    if (diff > 0.3) out.push("The unit prices differ by at most 30%, so the comparison needs working.");
    if (v.p1 === v.p2) out.push("The two prices differ.");
    return out;
  },

  answer(v) {
    return compare(unitPrice(v, v.a1, v.p1), unitPrice(v, v.a2, v.p2)) < 0 ? "Pack A" : "Pack B";
  },

  // A second way, whole numbers only: cross-multiply (price A × amount B against price B × amount A).
  check: (v) => (v.p1 * v.a2 < v.p2 * v.a1 ? "Pack A" : "Pack B"),

  key: (v) => `${v.mode}|${v.a1}|${v.p1}|${v.a2}|${v.p2}`, // the maths only, never the product
  features: (v) => {
    const smallerWins = (v.a1 < v.a2) === (v.p1 * v.a2 < v.p2 * v.a1);
    return { mode: v.mode, product: PRODUCTS[v.product][0], winner: smallerWins ? "smaller pack" : "larger pack" };
  },

  card(v) {
    const [, kind, heading] = PRODUCTS[v.product];
    const unit = kind === "count" ? 1 : 100;
    const tbl = (a: number, p: number) => table([heading, "Pence"], [[String(a), String(p)], [String(unit), cell(unitPrice(v, a, p))]], [step(F(a), F(unit))], true);
    return card([
      t(`Pack A: ${packText(v, v.a1)} for ${price(v.p1)}`),
      t(`Pack B: ${packText(v, v.a2)} for ${price(v.p2)}`),
      t("Which pack is the better value for money? You must show your working."),
      working(8), tbl(v.a1, v.p1), tbl(v.a2, v.p2),
      answerLine(bestBuy.answer(v), "", ""),
    ]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.06-ratio-total                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

export type RatioTotalValues = { mode: "triangle" | "quadrilateral" | "length" | "area"; parts: number[]; /** perimeter (cm) for rectangles */ total: number; /** which part is asked: "largest" | "smallest" | "length" | "width" */ ask: "largest" | "smallest" | "length" | "width" };
const RT_MODES = ["triangle", "quadrilateral", "length", "area"] as const;
const g2 = (a: number, b: number): number => (b ? g2(b, a % b) : a);
const rtTotal = (v: RatioTotalValues) => (v.mode === "triangle" ? 180 : v.mode === "quadrilateral" ? 360 : v.total);
const rtParts = (v: RatioTotalValues) => (v.mode === "length" || v.mode === "area" ? 2 * (v.parts[0] + v.parts[1]) : v.parts.reduce((a, b) => a + b, 0));
const askedParts = (v: RatioTotalValues) => (v.ask === "largest" || v.ask === "length" ? Math.max(...v.parts) : Math.min(...v.parts));

export const ratioTotal: QuestionFamily<RatioTotalValues> = withHelp({
  id: "np17.06-ratio-total",
  version: 1,
  objective: "NP17.06",
  title: "Shapes and ratio: a ratio and a total",
  levels: [
    { level: 1, name: "Angles in a triangle", adds: "Count the parts; 180° is the total; scale to 1 part, then to the angle asked." },
    { level: 2, name: "Angles in a quadrilateral", adds: "Four parts, and the total is 360°." },
    { level: 3, name: "Rectangle perimeter", adds: "Each side counts twice in the perimeter: the parts all the way round, then 1 part, then the side." },
    { level: 4, name: "Rectangle area", adds: "Both sides from the perimeter, then length × width." },
  ],

  draw(r, level) {
    const mode = RT_MODES[level - 1];
    if (mode === "triangle") return { mode, parts: [r.int(1, 9), r.int(1, 9), r.int(1, 9)], total: 180, ask: r.pick(["largest", "smallest"] as const) };
    if (mode === "quadrilateral") return { mode, parts: [r.int(1, 9), r.int(1, 9), r.int(1, 9), r.int(1, 9)], total: 360, ask: r.pick(["largest", "smallest"] as const) };
    const l = r.int(2, 9), w = r.int(1, l - 1);
    return { mode, parts: [l, w], total: 2 * (l + w) * r.int(1, 12), ask: mode === "area" ? "length" : r.pick(["length", "width"] as const) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== RT_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.parts.reduce(g2) !== 1) out.push("The ratio is in its simplest form.");
    if (new Set(v.parts).size === 1) out.push("The parts are not all equal.");
    const n = rtParts(v), total = rtTotal(v);
    if (total % n) out.push("One part is a whole number.");
    const one = total / n;
    if (v.mode === "triangle" || v.mode === "quadrilateral") {
      if (v.parts.some((p) => p * one >= 180)) out.push("Every angle is less than 180°.");
      const asked = v.ask === "largest" ? Math.max(...v.parts) : Math.min(...v.parts);
      if (v.parts.filter((p) => p === asked).length > 1) out.push(`The ${v.ask} angle is one angle, not a tie.`);
    } else {
      if (v.total < 12 || v.total > 120) out.push("The perimeter is 12 cm to 120 cm.");
      if (v.parts[0] <= v.parts[1]) out.push("The length is longer than the width.");
      if (v.parts[0] > 4 * v.parts[1]) out.push("The rectangle is not a thin strip: length at most 4 times the width.");
    }
    if (askedParts(v) === 1 && v.mode !== "area") out.push("The part asked is more than 1 part, so the table scales up from 1.");
    if (n === 1) out.push("Never 1 part in all.");
    return out;
  },

  answer(v) {
    const one = rtTotal(v) / rtParts(v);
    if (v.mode === "area") return `${one * v.parts[0] * one * v.parts[1]} cm²`;
    const x = one * askedParts(v);
    return v.mode === "length" ? `${x} cm` : `${x}°`;
  },

  // A second way: as a fraction of the total (parts asked ÷ all the parts × the total); area as the fraction of the
  // half perimeter for each side.
  check(v) {
    if (v.mode === "area") {
      const half = F(v.total, 2), s = v.parts[0] + v.parts[1];
      return `${dec(mul(mul(half, F(v.parts[0], s)), mul(half, F(v.parts[1], s))))} cm²`;
    }
    const x = mul(F(rtTotal(v)), F(askedParts(v), rtParts(v)));
    return v.mode === "length" ? `${dec(x)} cm` : `${dec(x)}°`;
  },

  key: (v) => `${v.mode}|${v.parts.join(":")}|${v.total}|${v.ask}`,
  features: (v) => ({ mode: v.mode, ask: v.ask }),

  card(v) {
    const ratio = v.parts.join(" : ");
    const n = rtParts(v), total = rtTotal(v), one = total / n, k = askedParts(v);
    const rows3 = (head: string) => table(["Parts", head], [[h(String(n)), h(String(total))], ["1", h(String(one))], [h(String(k)), h(String(one * k))]], [h(`÷ ${n}`), h(`× ${k}`)]);
    if (v.mode === "triangle" || v.mode === "quadrilateral")
      return card([
        t(`The angles in a ${v.mode} are in the ratio ${ratio}. Work out the size of the ${v.ask} angle.`),
        working(8), rows3("Degrees"), answerLine(String(one * k), "°", ""),
      ]);
    const lengthAndWidth = `The length and width of a rectangle are in the ratio ${ratio}. The perimeter is ${v.total} cm.`;
    if (v.mode === "length")
      return card([
        t(`${lengthAndWidth} Work out the ${v.ask} of the rectangle.`),
        working(8), rows3("cm"), answerLine(String(one * k), " cm", ""),
      ]);
    return card([
      t(`${lengthAndWidth} Work out the area of the rectangle.`),
      working(12), rows3("cm"), answerLine(String(one * v.parts[0] * one * v.parts[1]), " cm²", ""),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.06-similar-sides                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

export type SimilarValues = {
  mode: "ratio" | "matching" | "backwards";
  shape: "Shapes" | "Triangles" | "Rectangles";
  /** ratio a : b (ratio, backwards), or the matching pair: side of A, side of B (matching) */
  a: number; b: number;
  /** the side given: of A (ratio, matching), of B (backwards) */
  s: number;
};
const SIM_MODES = ["ratio", "backwards", "matching"] as const;
const simAnswer = (v: SimilarValues) => (v.mode === "backwards" ? mul(F(v.s), F(v.a, v.b)) : mul(F(v.s), F(v.b, v.a)));

export const similarSides: QuestionFamily<SimilarValues> = withHelp({
  id: "np17.06-similar-sides",
  version: 1,
  objective: "NP17.06",
  title: "Similar shapes: missing lengths",
  levels: [
    { level: 1, name: "From a ratio", adds: "The lengths in A and B are in a ratio: the ratio is the first row, then scale up." },
    { level: 2, name: "Work backwards", adds: "A side of B is given: scale the B column by a whole number to find the matching side of A." },
    { level: 3, name: "From matching sides", adds: "A pair of matching sides is given: scale it to 1 cm in A (a decimal), then to the side asked." },
  ],

  draw(r, level) {
    const mode = SIM_MODES[level - 1];
    if (mode === "matching") {
      const shape = r.pick(["Rectangles", "Triangles"] as const);
      return { mode, shape, a: r.int(2, 12), b: r.int(3, 40), s: r.int(2, 15) };
    }
    const a = r.int(2, 9), b = r.int(1, 9);
    return { mode, shape: r.pick(["Shapes", "Triangles", "Rectangles"] as const), a, b, s: (mode === "ratio" ? a : b) * r.int(2, 9) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== SIM_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.a === v.b) out.push("The shapes are different sizes.");
    // A believable enlargement on a Model board: the scale factor B ÷ A is between 1/4 and 4 (no 8 : 1).
    if (v.b > 4 * v.a || v.a > 4 * v.b) out.push("The scale factor is between 1/4 and 4.");
    if (g2(v.a, v.b) !== 1 && v.mode !== "matching") out.push("The ratio is in its simplest form.");
    const ans = simAnswer(v);
    if (!isShort(ans, 1)) out.push("The answer has at most 1 decimal place.");
    if (compare(ans, F(1)) < 0 || compare(ans, F(80)) > 0) out.push("Lengths are 1 cm to 80 cm.");
    if (v.mode === "matching") {
      if (v.s === v.a) out.push("The side asked about is another side of A.");
      if (!isShort(F(v.b, v.a), 2)) out.push("1 cm in A is a short decimal in B.");
      if (F(v.b, v.a).d === 1) out.push("The scale factor is not a whole number (that is level 1's ratio form).");
      if (v.b > 40 || v.s > 15) out.push("Lengths are believable.");
    }
    return out;
  },

  answer: (v) => `${dec(simAnswer(v))} cm`,

  // A second way: through 1 cm of the shape the side is given in (for the ratio forms), or by the scale factor B ÷ A
  // written as a decimal and multiplied (matching).
  check(v) {
    if (v.mode === "matching") return `${dec(mul(F(v.s), div(F(v.b), F(v.a))))} cm`;
    const parts = div(F(v.s), F(v.mode === "ratio" ? v.a : v.b));
    return `${dec(mul(parts, F(v.mode === "ratio" ? v.b : v.a)))} cm`;
  },

  key: (v) => `${v.mode}|${v.a}|${v.b}|${v.s}`,
  features: (v) => ({ mode: v.mode, shape: v.shape, enlarge: (v.mode === "backwards" ? v.a > v.b : v.b > v.a) ? "bigger" : "smaller" }),

  card(v) {
    const ans = simAnswer(v);
    const heads = ["A (cm)", "B (cm)"];
    if (v.mode === "matching") {
      const one = F(v.b, v.a);
      return card([
        t(`${v.shape} A and B are mathematically similar. A ${v.a} cm side of A matches a ${v.b} cm side of B. Another side of A is ${v.s} cm. Work out the matching side of B.`),
        working(8),
        table(heads, [[String(v.a), String(v.b)], ["1", h(cell(one))], [String(v.s), h(cell(ans))]], [h(step(F(v.a), unitOne)), h(step(unitOne, F(v.s)))]),
        answerLine(dec(ans), " cm", ""),
      ]);
    }
    const intro = `${v.shape} A and B are mathematically similar. The lengths in A and B are in the ratio ${v.a} : ${v.b}.`;
    if (v.mode === "ratio")
      return card([
        t(`${intro} One side of A is ${v.s} cm. Work out the matching side of B.`),
        working(8),
        table(heads, [[String(v.a), String(v.b)], [String(v.s), h(cell(ans))]], [h(step(F(v.a), F(v.s)))]),
        answerLine(dec(ans), " cm", ""),
      ]);
    return card([
      t(`${intro} One side of B is ${v.s} cm. Work out the matching side of A.`),
      working(8),
      table(heads, [[String(v.a), String(v.b)], [h(cell(ans)), String(v.s)]], [h(step(F(v.b), F(v.s)))]),
      answerLine(dec(ans), " cm", ""),
    ]);
  },
});

