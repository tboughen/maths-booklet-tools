/**
 * Question family a7.10-real-life-gradient (A7.10, Year 9 Foundation, 15 Dec 2026): a straight-line real-life graph that
 * does not start at 0 (a fixed charge plus a cost for each unit, or a tank or candle that starts full): read where it
 * starts, find the rate (its gradient) and use both past the end of the graph.
 *
 * Exam evidence: 1MA1 NOV 2018 1F Q12 (Tom's lorry: "For each delivery, there is a fixed charge plus a charge for the
 * distance. (a) How much is the fixed charge? (b) one delivery is 20 miles more than the other: the difference between
 * the two delivery costs"), JUN 2018 3H Q12 (volume of liquid starting at 4 litres: find the gradient; what the intercept
 * represents), JUN 2022 3H Q8 (electricity cost per unit: the gradient), JUN 2023 2F Q10 (car park: cost for 4 hours,
 * then working back from £9), MOCK SET 04 1H Q3 (a tank filled at a constant rate).
 *
 * Levels:
 * 1. Where it starts: the fixed charge (the value at 0): read where the line meets the up axis.
 * 2. The rate: the cost for each unit (the gradient, never value ÷ amount because the line does not start at 0), or
 *    the difference between two costs whose amounts differ by a given number of units (NOV 2018 1F Q12b).
 * 3. Beyond the graph: the value for an amount past the end of the across axis (start + amount × rate).
 * 4. Beyond the graph, backwards: the amount for a value past the top of the graph, or when a tank or candle runs out.
 *
 * "Explain what the gradient (or intercept) represents" is the exam's own question, but its answer is words; here the
 * pupil gives what it represents as a number with its unit (the fixed charge is £5; the plumber charges £30 an hour),
 * so every answer can be checked. Every point the line passes through that a pupil needs (its start, its end and a
 * point on a 1 cm line) is a 2 mm grid crossing, so readings are exact.
 *
 * Each answer is worked out two ways: answer() from the start value c and rate m (c + m × amount, (value − c) ÷ m);
 * check() from the two ends of the drawn line in small squares (rise ÷ run, then stepping along whole squares).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, compare, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { ask as askItem, axis, card, checkGraphTemplate, graph, helpOf, line, money, moneyNumber, text, val, working, type Item } from "./a7-real-life-helpers";

type Ctx = {
  id: string;
  stem: string[]; x: string; y: string;
  /** The unit of the value up ("£" for money) and the amount across, as words. */
  yUnit: string; xUnit: string; xOne: string;
  /** Start values and rates allowed (rate negative for a tank or candle going down), and the largest amount believable. */
  c: number[]; m: number[]; most: number;
  /** `beyond` gets the amount with its unit ("12 hours", "16 kg"); `back` the value with its unit ("£40"). */
  fixed: string; rate: string; diff?: (k: string) => string; beyond: (x: string) => string; back: (y: string) => string; empty?: string;
  more: string; fixedLabel: string; rateLabel: string; fixedHint: string;
};
const range = (lo: number, hi: number, step: number) => { const out: number[] = []; for (let x = lo; x <= hi + 1e-9; x += step) out.push(Math.round(x * 100) / 100); return out; };

export const CONTEXTS: readonly Ctx[] = [
  {
    id: "taxi",
    stem: ["A taxi company charges a fixed amount plus an amount for each mile.", "You can use this graph to find the cost of a journey."],
    x: "Distance (miles)", y: "Cost (£)", yUnit: "£", xUnit: "miles", xOne: "mile", c: range(2, 8, 1), m: range(1, 3, 0.5), most: 30,
    fixed: "How much is the fixed amount?", rate: "Work out the charge for each mile.",
    diff: (k) => `One journey is ${k} miles longer than another. Work out the difference between the costs of the two journeys.`,
    beyond: (x) => `Work out the cost of a journey of ${x}.`, back: (y) => `A journey costs ${y}. How many miles long is the journey?`,
    more: "The company charges in the same way for longer journeys.", fixedLabel: "Fixed amount", rateLabel: "Charge for each mile", fixedHint: "The fixed amount is the cost for 0 miles.",
  },
  {
    id: "delivery",
    stem: ["Tom uses his lorry to deliver bricks.", "For each delivery, there is a fixed charge plus a charge for the distance."],
    x: "Distance (miles)", y: "Delivery cost (£)", yUnit: "£", xUnit: "miles", xOne: "mile", c: range(5, 40, 5), m: range(0.5, 3, 0.5), most: 300,
    fixed: "How much is the fixed charge?", rate: "Work out the charge for each mile.",
    diff: (k) => `The distance of one delivery is ${k} miles more than the distance of another delivery. Work out the difference between the two delivery costs.`,
    beyond: (x) => `Work out the cost of a delivery of ${x}.`, back: (y) => `A delivery costs ${y}. How many miles is the delivery?`,
    more: "Tom charges in the same way for longer deliveries.", fixedLabel: "Fixed charge", rateLabel: "Charge for each mile", fixedHint: "The fixed charge is the cost for 0 miles.",
  },
  {
    id: "plumber",
    stem: ["A plumber charges a call-out fee plus an amount for each hour he works.", "You can use this graph to find how much he charges."],
    x: "Time (hours)", y: "Charge (£)", yUnit: "£", xUnit: "hours", xOne: "hour", c: range(30, 90, 10), m: range(20, 60, 5), most: 12,
    fixed: "How much is the call-out fee?", rate: "How much does the plumber charge for each hour?",
    diff: (k) => `One job takes ${k} hours longer than another job. Work out the difference between the two charges.`,
    beyond: (x) => `Work out how much the plumber charges for a job of ${x}.`, back: (y) => `The plumber charges ${y} for a job. How many hours does the job take?`,
    more: "He charges in the same way for longer jobs.", fixedLabel: "Call-out fee", rateLabel: "Charge for each hour", fixedHint: "The call-out fee is the charge for 0 hours.",
  },
  {
    id: "car hire",
    stem: ["A company hires out cars. It charges a fixed fee plus an amount for each day.", "You can use this graph to find the cost of hiring a car."],
    x: "Number of days", y: "Cost (£)", yUnit: "£", xUnit: "days", xOne: "day", c: range(20, 80, 10), m: range(15, 50, 5), most: 28,
    fixed: "How much is the fixed fee?", rate: "Work out the cost for each day.",
    diff: (k) => `Amir hires a car for ${k} days longer than Beth. How much more does Amir pay?`,
    beyond: (x) => `Work out the cost of hiring a car for ${x}.`, back: (y) => `Hiring a car costs ${y}. For how many days is the car hired?`,
    more: "The company charges in the same way for longer hires.", fixedLabel: "Fixed fee", rateLabel: "Cost for each day", fixedHint: "The fixed fee is the cost for 0 days.",
  },
  {
    id: "spring",
    stem: ["Weights are hung on a spring.", "The graph shows the length of the spring for different masses."],
    x: "Mass (kg)", y: "Length (cm)", yUnit: "cm", xUnit: "kg", xOne: "kg", c: range(10, 30, 2), m: range(1, 5, 0.5), most: 20,
    fixed: "What is the length of the spring with no weight on it?", rate: "How much longer does the spring get for each kg?",
    beyond: (x) => `Work out the length of the spring when ${x} hangs on it.`, back: (y) => `What mass makes the spring ${y} long?`,
    more: "The spring keeps stretching in the same way.", fixedLabel: "Length with no weight", rateLabel: "Stretch for each kg", fixedHint: "With no weight, the mass is 0 kg.",
  },
  {
    id: "tank filling",
    stem: ["Water flows into a tank at a constant rate.", "The graph shows the volume of water in the tank."],
    x: "Time (minutes)", y: "Volume (litres)", yUnit: "litres", xUnit: "minutes", xOne: "minute", c: range(10, 100, 10), m: range(2, 40, 2), most: 60,
    fixed: "How much water was in the tank at the start?", rate: "How many litres of water flow into the tank each minute?",
    beyond: (x) => `Work out the volume of water in the tank after ${x}.`, back: (y) => `After how many minutes will there be ${y} of water in the tank?`,
    more: "The water keeps flowing at the same rate.", fixedLabel: "Volume at the start", rateLabel: "Litres in each minute", fixedHint: "The start is 0 minutes.",
  },
  {
    id: "tank emptying",
    stem: ["Water flows out of a tank at a constant rate.", "The graph shows the volume of water in the tank."],
    x: "Time (minutes)", y: "Volume (litres)", yUnit: "litres", xUnit: "minutes", xOne: "minute", c: range(100, 500, 20), m: range(-40, -4, 2), most: 200,
    fixed: "How much water was in the tank at the start?", rate: "How many litres of water flow out of the tank each minute?",
    beyond: (x) => `Work out the volume of water in the tank after ${x}.`, back: () => "", empty: "How many minutes does it take for the tank to empty?",
    more: "The water keeps flowing out at the same rate.", fixedLabel: "Volume at the start", rateLabel: "Litres out each minute", fixedHint: "The start is 0 minutes.",
  },
  {
    id: "candle",
    stem: ["A candle burns down at a constant rate.", "The graph shows the height of the candle after it is lit."],
    x: "Time (hours)", y: "Height (cm)", yUnit: "cm", xUnit: "hours", xOne: "hour", c: range(10, 30, 2), m: range(-3, -0.5, 0.5), most: 60,
    fixed: "How tall was the candle when it was lit?", rate: "By how many centimetres does the candle go down each hour?",
    beyond: (x) => `Work out the height of the candle after ${x}.`, back: () => "", empty: "How many hours does the candle take to burn down completely?",
    more: "The candle keeps burning at the same rate.", fixedLabel: "Height when lit", rateLabel: "Fall each hour", fixedHint: "When it is lit, the time is 0 hours.",
  },
];

const X_PER = [1, 2, 5, 10, 20, 50] as const;
const Y_PER = [1, 2, 5, 10, 20, 50, 100] as const;

export type GradientValues = {
  ctx: number;
  xPer: number; yPer: number; xSq: number; ySq: number;
  /** The value at 0 and the rate a unit (exact: whole or halves). */
  c: number; m: number;
  ask: "fixed" | "rate" | "diff" | "beyond" | "back" | "empty";
  /** The amount (diff, beyond) or value (back) the question gives. */
  given?: number;
};

const F = (n: number, d = 1) => frac(n, d);
/** An exact fraction from a short decimal such as 2.5 or −0.5. */
const exact = (x: number) => frac(Math.round(x * 100), 100);
const xMax = (v: GradientValues) => v.xPer * v.xSq;
const yMax = (v: GradientValues) => v.yPer * v.ySq;
const at = (v: GradientValues, x: Fraction) => add(exact(v.c), mul(exact(v.m), x));
/** True when a value sits on a 2 mm grid line of the up axis. */
const onYLine = (v: GradientValues, y: Fraction) => mul(y, F(5, v.yPer)).d === 1;
const askFor = (level: number, ctx: Ctx): GradientValues["ask"][] =>
  level === 1 ? ["fixed"] : level === 2 ? (ctx.diff ? ["rate", "diff"] : ["rate"]) : level === 3 ? ["beyond"] : [ctx.empty ? "empty" : "back"];
const levelOf = (ask: GradientValues["ask"]) => ({ fixed: 1, rate: 2, diff: 2, beyond: 3, back: 4, empty: 4 })[ask];

/** Value with its unit: "£5", "£2.50", "12 cm", "40 litres". */
const show = (ctx: Ctx, f: Fraction) => (ctx.yUnit === "£" ? money(f) : `${val(f)} ${ctx.yUnit}`);
const amountText = (ctx: Ctx, n: number) => `${n} ${n === 1 ? ctx.xOne : ctx.xUnit}`;

/** Every scale, start and rate whose line reads well, for one context (cached). */
const CACHE = new Map<number, Omit<GradientValues, "ask" | "given">[]>();
function lines(ctx: number) {
  let out = CACHE.get(ctx);
  if (out) return out;
  out = [];
  const C = CONTEXTS[ctx];
  for (const xPer of X_PER) for (const yPer of Y_PER) for (const xSq of [5, 6]) for (const ySq of [4, 5]) for (const c of C.c) for (const m of C.m) {
    const v = { ctx, xPer, yPer, xSq, ySq, c, m };
    if (!lineProblems(v).length) out.push(v);
  }
  CACHE.set(ctx, out);
  return out;
}

function lineProblems(v: Omit<GradientValues, "ask" | "given">): string[] {
  const out: string[] = [];
  const g = v as GradientValues, C = CONTEXTS[v.ctx];
  const start = exact(v.c), end = at(g, F(xMax(g))), top = F(yMax(g));
  if (!onYLine(g, start) || !onYLine(g, end)) out.push("The line starts and ends on grid crossings.");
  if (xMax(g) > C.most) out.push("The across axis stops at a believable amount.");
  if (v.m > 0) {
    if (compare(start, F(yMax(g), 2)) > 0 || compare(start, F(v.yPer, 5)) < 0) out.push("The line starts above 0 and at most half way up.");
    if (compare(end, top) > 0 || compare(end, mul(top, F(3, 5))) < 0) out.push("The line ends at least 60% of the way up the graph, inside it.");
  } else {
    if (compare(start, top) > 0 || compare(start, mul(top, F(3, 5))) < 0) out.push("The line starts at least 60% of the way up.");
    if (compare(end, F(v.yPer, 5)) < 0 || compare(end, F(yMax(g), 2)) > 0) out.push("The line goes at least half way down without reaching 0.");
  }
  // A point on a 1 cm line inside the graph is also a grid crossing, so the rate reads from whole squares.
  let inner = 0;
  for (let k = 1; k < g.xSq; k++) if (onYLine(g, at(g, F(k * v.xPer)))) inner++;
  if (!inner) out.push("The line passes through a grid crossing on a 1 cm line inside the graph.");
  return out;
}

const LEVELS = [
  { level: 1, name: "Where it starts", adds: "Read the value where the line meets the up axis: the fixed charge, or what there was at the start." },
  { level: 2, name: "The rate", adds: "Find the rate (the gradient): the cost for each unit, or the difference for a number of units more. The line does not start at 0, so value ÷ amount is wrong." },
  { level: 3, name: "Beyond the graph", adds: "Use the start and the rate together for an amount past the end of the graph." },
  { level: 4, name: "Beyond the graph, backwards", adds: "Work back from a value past the top of the graph, or find when a tank or candle runs out." },
] as const;

export const realLifeGradient: QuestionFamily<GradientValues> = {
  id: "a7.10-real-life-gradient",
  version: 1,
  objective: "A7.10",
  title: "Fixed charge and rate from a real-life graph",
  levels: LEVELS,

  draw(r, level) {
    // Tanks and candles that go down have no "back" question, only when they run out: they fit every level.
    const ctx = r.int(0, CONTEXTS.length - 1);
    const C = CONTEXTS[ctx];
    const base = r.pick(lines(ctx));
    if (!base) return null;
    const ask = r.pick(askFor(level, C));
    const v: GradientValues = { ...base, ask };
    if (ask === "diff") {
      const ks = [2, 3, 4, 5, 10, 15, 20, 25, 30, 50].filter((k) => k <= xMax(v));
      if (!ks.length) return null;
      v.given = r.pick(ks);
    }
    if (ask === "beyond") {
      const xs = range(xMax(v) + 1, C.most, 1).filter((x) => x % (xMax(v) >= 20 ? 5 : 1) === 0);
      if (!xs.length) return null;
      v.given = r.pick(xs);
    }
    if (ask === "back") {
      // A whole amount past the end whose value is believable, given as the value.
      const xs = range(xMax(v) + 1, C.most, 1).filter((x) => x % (xMax(v) >= 20 ? 5 : 1) === 0);
      if (!xs.length) return null;
      const x = r.pick(xs), y = at(v, F(x));
      if (y.d !== 1 && C.yUnit !== "£") return null;
      v.given = y.n / y.d;
    }
    return v;
  },

  problems(v, level) {
    const out = lineProblems(v);
    const C = CONTEXTS[v.ctx];
    if (!C.c.includes(v.c) || !C.m.includes(v.m)) out.push("The start and rate are believable for the context.");
    if (!askFor(level, C).includes(v.ask) || levelOf(v.ask) !== level) out.push("The question asked belongs to another level.");
    const ans = answerOf(v);
    if (!ans || compare(ans, F(0)) <= 0) out.push("The answer is a positive amount.");
    if (v.ask === "diff") {
      if (!v.given || v.given < 2) out.push("The difference in amount is at least 2 units.");
      if (v.given && v.given > xMax(v)) out.push("The difference in amount fits on the graph.");
    }
    if (v.ask === "beyond") {
      if (!v.given || v.given <= xMax(v) || v.given > C.most || !Number.isInteger(v.given)) out.push("The amount is a believable whole number past the end of the graph.");
      if (v.m < 0 && ans && compare(ans, F(0)) <= 0) out.push("The tank or candle has not run out yet.");
    }
    if (v.ask === "back") {
      if (!v.given || v.given <= yMax(v)) out.push("The value given is past the top of the graph.");
      if (ans && (ans.d !== 1 || ans.n <= xMax(v) || ans.n > C.most)) out.push("The amount found is a believable whole number past the end of the graph.");
    }
    if (v.ask === "empty" && ans && (ans.d !== 1 || ans.n <= xMax(v) || ans.n > C.most)) out.push("It runs out at a whole number past the end of the graph.");
    if (C.yUnit === "£" && ans && v.ask !== "back" && v.ask !== "empty" && mul(ans, F(100)).d !== 1) out.push("Money answers are whole pence.");
    if (C.yUnit !== "£" && ans && mul(ans, F(10)).d !== 1) out.push("The answer has at most one decimal place.");
    return out;
  },

  answer(v) {
    const C = CONTEXTS[v.ctx], a = answerOf(v)!;
    return v.ask === "back" || v.ask === "empty" ? amountText(C, a.n / a.d) : show(C, a);
  },

  // A second way, from the line as drawn: its two ends in small squares give the rate (rise ÷ run), and amounts past
  // the graph are reached a whole graph-width at a time from the right-hand end.
  check(v) {
    const C = CONTEXTS[v.ctx];
    const sx = F(v.xPer, 5), sy = F(v.yPer, 5);
    const startSq = div(exact(v.c), sy), endSq = div(at(v, F(xMax(v))), sy);
    const run = 5 * v.xSq;
    const ratePer = div(mul(sub(endSq, startSq), sy), mul(F(run), sx));
    const startVal = mul(startSq, sy);
    switch (v.ask) {
      case "fixed": return show(C, startVal);
      case "rate": return show(C, mul(ratePer, F(v.m < 0 ? -1 : 1)));
      case "diff": return show(C, mul(ratePer, F(v.given!)));
      case "beyond": {
        // From the right-hand end, step on by the extra amount.
        const endVal = mul(endSq, sy);
        return show(C, add(endVal, mul(ratePer, F(v.given! - xMax(v)))));
      }
      case "back": case "empty": {
        const target = v.ask === "empty" ? F(0) : F(v.given!);
        const endVal = mul(endSq, sy);
        const extra = div(sub(target, endVal), ratePer);
        const x = add(F(xMax(v)), extra);
        return amountText(C, x.n / x.d);
      }
    }
  },

  key: (v) => `${v.ctx}|${v.xPer}|${v.yPer}|${v.xSq}|${v.ySq}|${v.c}|${v.m}|${v.ask}|${v.given ?? ""}`,
  features: (v): Features => ({ context: CONTEXTS[v.ctx].id, ask: v.ask, way: v.m > 0 ? "up" : "down" }),

  card(v, template) {
    const C = CONTEXTS[v.ctx];
    const help = helpOf(template);
    const end = at(v, F(xMax(v)));
    // The gradient triangle (help): from 0 to the right-hand end (a grid crossing), as big as the graph allows.
    const k = v.xSq;
    const triangle = help === "full" && v.ask !== "fixed" ? { gradientTriangle: { x: 0, run: k * v.xPer, labels: "blank" } } : {};
    const seg = { kind: "segment", start: { x: 0, y: v.c }, end: { x: xMax(v), y: end.n / end.d }, ...triangle };
    const g = graph(axis(v.xSq, v.xPer, C.x), axis(v.ySq, v.yPer, C.y), [seg]);
    const a = answerOf(v)!;
    const money$ = C.yUnit === "£";
    const valueAnswer = () => (money$ ? line(moneyNumber(a), "", "£") : line(val(a), C.yUnit));
    let ask = "", answer: Item;
    const givenVal = v.ask === "back" ? (money$ ? money(F(v.given!)) : `${val(F(v.given!))} ${C.yUnit}`) : "";
    switch (v.ask) {
      case "fixed": ask = C.fixed; answer = valueAnswer(); break;
      case "rate": ask = C.rate; answer = valueAnswer(); break;
      case "diff": ask = C.diff!(String(v.given)); answer = valueAnswer(); break;
      case "beyond": ask = `${C.more} ${C.beyond(C.xUnit === "kg" ? `${v.given} kg` : amountText(C, v.given!))}`; answer = valueAnswer(); break;
      case "back": ask = `${C.more} ${C.back(givenVal)}`; answer = line(String(a.n), C.xUnit); break;
      case "empty": ask = `${C.more} ${C.empty!}`; answer = line(String(a.n), C.xUnit); break;
    }
    const helpItems: Item[] = [];
    if (help !== "none") {
      if (v.ask === "fixed") { if (help === "full") helpItems.push(text(C.fixedHint)); }
      else if (v.ask === "rate" || v.ask === "diff") {
        if (v.ask === "diff") helpItems.push(rateLine(v, C));
      } else {
        helpItems.push(line(money$ ? moneyNumber(exact(v.c)) : val(exact(v.c)), money$ ? "" : C.yUnit, `${C.fixedLabel} = ${money$ ? "£" : ""}`.trim()), rateLine(v, C));
      }
    }
    return card([text(C.stem[0]), text(C.stem[1]), g, askItem(ask), ...helpItems, working(helpItems.length ? 8 : 14), answer!]);
  },

  checkTemplate: checkGraphTemplate,
};

const rateLine = (v: GradientValues, C: Ctx) => {
  const m = exact(Math.abs(v.m)), money$ = C.yUnit === "£";
  return line(money$ ? moneyNumber(m) : val(m), money$ ? "" : C.yUnit, `${C.rateLabel} = ${money$ ? "£" : ""}`.trim());
};

/** The answer from the start c and the rate m. */
function answerOf(v: GradientValues): Fraction | null {
  const c = exact(v.c), m = exact(v.m);
  switch (v.ask) {
    case "fixed": return c;
    case "rate": return mul(m, F(v.m < 0 ? -1 : 1));
    case "diff": return v.given ? mul(m, F(v.given)) : null;
    case "beyond": return v.given ? add(c, mul(m, F(v.given))) : null;
    case "back": return v.given ? div(sub(F(v.given), c), m) : null;
    case "empty": return div(c, mul(m, F(-1)));
  }
}

export const A7_GRADIENT = [realLifeGradient] as unknown as QuestionFamily<never>[];
