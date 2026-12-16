/**
 * Question family a7.10-conversion-graph (A7.10, Year 9 Foundation, 15 Dec 2026): read a straight-line conversion graph
 * through the origin, as Edexcel Foundation papers ask it ("You can use this graph to change between miles and
 * kilometres." then "Change 10 miles into kilometres.").
 *
 * Exam evidence: 1MA1 NOV 2024 3F Q11 (kilometres across, miles up; 10 miles to km, then a value past the graph),
 * NOV 2022 3F Q14 (850 grams to ounces read back; 80 ounces to grams beyond a graph that stops at 35), JUN 2024 2F Q16
 * (6 ounces to grams; 1 kg to ounces), JUN 2017 2F Q11 (74 cm to inches, read back), NOV 2020 3F Q18 (345 US dollars
 * to pounds on a graph that stops at $70: beyond the graph, the other way).
 *
 * Levels:
 * 1. Read across: the value given is on the across axis; read up to the line and across.
 * 2. Read back: the value given is on the up axis; read across to the line and down.
 * 3. Beyond the graph: the value given is past the end of the across axis; read a point and scale it.
 * 4. Beyond the graph, the other way: the value given is past the top of the up axis.
 *
 * Exact reads (Tim's rule, not the exam's): Edexcel lines use true rates (1 ounce = 28.35 g) and accept a range of
 * readings; here every rate is the rounded rate the exam's own graph shows (5 miles = 8 km, 1 ounce = 28 g, £5 = €6,
 * £4 = $5 (euros in words: the worksheet font has no € sign), 5 kg = 11 pounds, 2 gallons = 9 litres, 2 inches = 5 cm) and every value given or read sits on a 2 mm grid
 * crossing the line passes through, so each question has one answer. The units of measure come both ways round (miles
 * across or kilometres across), as the papers draw them.
 *
 * Not np17.04-direct-graph (NP17.04, Year 10 review): that family scales a direct-proportion line in a ratio table; this
 * one is the Year 9 skill of reading a conversion graph, and its beyond-the-graph levels use the graph's own axes.
 *
 * Each answer is worked out two ways: answer() uses the conversion rate (value × b ÷ a); check() counts small squares
 * along to the crossing and reads the squares up (levels 3 and 4: the point read on the graph, times the multiplier).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { div, frac, mul, type Fraction } from "../engine/fraction";
import { ask as askItem, axis, card, checkGraphTemplate, graph, helpOf, line, money, moneyNumber, text, val, working, type Item } from "./a7-real-life-helpers";
import { unitRatio } from "./np17-compound";

type Unit = { title: string; word: string; money?: string; most: number };
type Conversion = { between: string; x: Unit; y: Unit; a: number; b: number };

const MILES: Unit = { title: "miles", word: "miles", most: 500 };
const KM: Unit = { title: "kilometres", word: "kilometres", most: 800 };
/** a units across = b units up. */
export const CONVERSIONS: readonly Conversion[] = [
  { between: "miles and kilometres", x: MILES, y: KM, a: 5, b: 8 },
  { between: "kilometres and miles", x: KM, y: MILES, a: 8, b: 5 },
  { between: "pounds (£) and euros", x: { title: "Pounds (£)", word: "pounds", money: "£", most: 1000 }, y: { title: "Euros", word: "euros", most: 1200 }, a: 5, b: 6 },
  { between: "British pounds (£) and US dollars ($)", x: { title: "British pounds (£)", word: "pounds", money: "£", most: 1000 }, y: { title: "US dollars ($)", word: "US dollars", money: "$", most: 1250 }, a: 4, b: 5 },
  { between: "kilograms and pounds", x: { title: "kilograms", word: "kg", most: 200 }, y: { title: "pounds", word: "pounds", most: 440 }, a: 5, b: 11 },
  { between: "gallons and litres", x: { title: "gallons", word: "gallons", most: 100 }, y: { title: "litres", word: "litres", most: 450 }, a: 2, b: 9 },
  { between: "inches and centimetres", x: { title: "inches", word: "inches", most: 200 }, y: { title: "centimetres", word: "cm", most: 500 }, a: 2, b: 5 },
  { between: "ounces and grams", x: { title: "ounces", word: "ounces", most: 200 }, y: { title: "grams", word: "grams", most: 5000 }, a: 5, b: 140 },
];
const PER = [1, 2, 5, 10, 20, 50, 100, 200] as const;

export type ConversionValues = {
  ctx: number;
  xPer: number; yPer: number; xSq: number; ySq: number;
  /** Levels 1 and 3 give a value across ("x"); levels 2 and 4 give a value up ("y"). */
  given: "x" | "y";
  /** The value given, in its own units (a whole number). */
  value: number;
};

const C = (v: ConversionValues) => CONVERSIONS[v.ctx];
const rate = (v: ConversionValues) => frac(C(v).b, C(v).a);
const F = (n: number, d = 1) => frac(n, d);
const beyond = (level: number) => level >= 3;
const givenFor = (level: number): "x" | "y" => (level % 2 === 1 ? "x" : "y");

/** Every grid crossing (in small squares, i across and j up) the line passes through, leaving out O. */
export function crossings(v: Pick<ConversionValues, "ctx" | "xPer" | "yPer" | "xSq" | "ySq">): { i: number; j: number; x: number; y: number }[] {
  const { a, b } = CONVERSIONS[v.ctx];
  const out: { i: number; j: number; x: number; y: number }[] = [];
  // i small squares across is i × xPer ÷ 5 units; up the line that is j = i × xPer × b ÷ (yPer × a) small squares.
  for (let i = 1; i <= 5 * v.xSq; i++) {
    const num = i * v.xPer * b, den = v.yPer * a;
    if (num % den) continue;
    const j = num / den;
    if (j <= 5 * v.ySq) out.push({ i, j, x: (i * v.xPer) / 5, y: (j * v.yPer) / 5 });
  }
  return out;
}

/** The point pupils read for a value past the graph: the furthest crossing whose value the given value is a multiple of. */
export function basePoint(v: ConversionValues) {
  const options = crossings(v).filter((p) => v.value % (v.given === "x" ? p.x : p.y) === 0);
  return options[options.length - 1];
}

/** "20 miles", "£40", "€48". */
const amount = (u: Unit, f: Fraction) => (u.money ? money(f, u.money) : `${val(f)} ${u.word}`);
const answerValue = (v: ConversionValues): Fraction => (v.given === "x" ? mul(F(v.value), rate(v)) : div(F(v.value), rate(v)));
const askText = (v: ConversionValues) => {
  const from = v.given === "x" ? C(v).x : C(v).y, to = v.given === "x" ? C(v).y : C(v).x;
  return `Change ${amount(from, F(v.value))} to ${to.word === "kg" ? "kilograms" : to.word === "cm" ? "centimetres" : to.word}.`;
};

const LEVELS = [
  { level: 1, name: "Read across", adds: "The value given is on the across axis: read up to the line, then across." },
  { level: 2, name: "Read back", adds: "The value given is on the up axis: read across to the line, then down." },
  { level: 3, name: "Beyond the graph", adds: "The value given is past the end of the graph: read a point, then multiply." },
  { level: 4, name: "Beyond the graph, the other way", adds: "The value given is past the top of the up axis: read a point, then multiply to find the value across." },
] as const;

export const conversionGraph: QuestionFamily<ConversionValues> = {
  id: "a7.10-conversion-graph",
  version: 1,
  objective: "A7.10",
  title: "Use a conversion graph",
  levels: LEVELS,

  draw(r, level) {
    const ctx = r.int(0, CONVERSIONS.length - 1);
    const given = givenFor(level);
    // Every scale whose line crosses the grid well for this context, then one of them.
    const scales: Omit<ConversionValues, "value">[] = [];
    for (const xPer of PER) for (const yPer of PER) for (const xSq of [5, 6]) for (const ySq of [4, 5]) {
      const s = { ctx, xPer, yPer, xSq, ySq, given };
      if (!lineProblems(s).length) scales.push(s);
    }
    if (!scales.length) return null;
    const s = r.pick(scales);
    const pts = crossings(s);
    if (!beyond(level)) {
      // Only whole-number values are given.
      const whole = pts.filter((p) => Number.isInteger(given === "x" ? p.x : p.y));
      if (!whole.length) return null;
      const p = r.pick(whole);
      return { ...s, value: given === "x" ? p.x : p.y };
    }
    const whole = pts.filter((p) => Number.isInteger(given === "x" ? p.x : p.y));
    if (!whole.length) return null;
    const p = r.pick(whole), m = r.int(2, 12);
    return { ...s, value: m * (given === "x" ? p.x : p.y) };
  },

  problems(v, level) {
    const out = lineProblems(v);
    if (out.length) return out;
    if (v.given !== givenFor(level)) out.push("The value given is on the other axis at this level.");
    const pts = crossings(v), along = v.given === "x" ? (p: { x: number }) => p.x : (p: { y: number }) => p.y;
    const end = v.given === "x" ? v.xPer * v.xSq : v.yPer * v.ySq;
    if (!Number.isInteger(v.value) || v.value <= 0) out.push("The value given is a positive whole number.");
    if (!beyond(level)) {
      if (!pts.some((p) => along(p as never) === v.value)) out.push("The value given and the answer sit on a grid crossing the line passes through.");
    } else {
      if (v.value <= end) out.push("The value given is past the end of the axis.");
      if (!basePoint(v)) out.push("A point on the graph scales exactly to the value given.");
      const from = v.given === "x" ? C(v).x : C(v).y;
      if (v.value > from.most) out.push("The value given is believable.");
      const p = basePoint(v);
      if (p && v.value / along(p as never) > 12) out.push("The multiplier is at most 12.");
      if (v.value % 5 && v.value > 50) out.push("A large value given is a multiple of 5.");
    }
    const ans = answerValue(v), to = v.given === "x" ? C(v).y : C(v).x;
    if (mul(ans, F(10)).d !== 1) out.push("The answer is a whole number or has one decimal place.");
    if ((to.money || to.word === "euros") && ans.d !== 1) out.push("Money answers are whole numbers of pounds, euros or dollars.");
    if (beyond(level) && ans.d !== 1) out.push("Past the graph, the answer is a whole number.");
    return out;
  },

  answer(v) {
    const to = v.given === "x" ? C(v).y : C(v).x;
    return amount(to, answerValue(v));
  },

  // A second way: count small squares. Levels 1 and 2: along to the crossing, then read the squares on the other axis.
  // Levels 3 and 4: the point read on the graph, times how many of it make the value given.
  check(v) {
    const to = v.given === "x" ? C(v).y : C(v).x;
    const p = crossings(v).find((q) => (v.given === "x" ? q.x : q.y) === v.value) ?? basePoint(v);
    if (!p) return "no crossing";
    const m = v.value / (v.given === "x" ? p.x : p.y);
    // p.j small squares up are p.j × yPer ÷ 5 units (p.i across are p.i × xPer ÷ 5).
    return amount(to, mul(F(m), v.given === "x" ? F(p.j * v.yPer, 5) : F(p.i * v.xPer, 5)));
  },

  key: (v) => `${v.ctx}|${v.xPer}|${v.yPer}|${v.xSq}|${v.ySq}|${v.given}|${v.value}`,
  features: (v): Features => ({ units: C(v).between, across: C(v).x.word, given: v.given }),

  card(v, template, level) {
    const lv = level ?? (v.given === "x" ? 1 : 2);
    const conv = C(v);
    const help = helpOf(template);
    const to = v.given === "x" ? conv.y : conv.x;
    const first = crossings(v)[0];
    const exact = crossings(v).find((p) => (v.given === "x" ? p.x : p.y) === v.value);
    const read = exact ?? basePoint(v);
    const objects: unknown[] = [{ kind: "line", start: { x: 0, y: 0 }, end: { x: first.x, y: first.y } }];
    const readKind = beyond(lv) ? "both" : v.given === "x" ? "y" : "x";
    const shownReading = !beyond(lv) && help === "full";
    objects.push({ kind: "reading", at: { x: read.x, y: read.y }, read: readKind, ...(shownReading ? {} : { answerOnly: true }) });
    const g = graph(axis(v.xSq, v.xPer, conv.x.title), axis(v.ySq, v.yPer, conv.y.title), objects);
    const answer = to.money ? line(moneyNumber(answerValue(v)), "", to.money) : line(val(answerValue(v)), to.word);
    const ask = askText(v);
    const helpItems: Item[] = [];
    if (help !== "none") {
      if (!beyond(lv)) {
        const up = v.given === "x";
        const unit = up ? conv.y : conv.x;
        const small = F((up ? v.yPer : v.xPer), 5);
        helpItems.push(line(unit.money ? money(small, unit.money) : val(small), unit.money ? "" : unit.word, "One small square ="));
      } else {
        const m = v.value / (v.given === "x" ? read.x : read.y);
        // Ratio table headings are words (the tool takes £ but not € or $): Pounds, Euros, US dollars, kg, Miles.
        // "kilometres" makes the table wider than a column: it heads as km.
        const head = (w: string) => (w === "kilometres" ? "km" : w);
        const headX = head(conv.x.word), headY = head(conv.y.word);
        const h = (s: string) => `[${s}]`;
        const full = help === "full";
        const gx = String(read.x), gy = String(read.y);
        const rows = v.given === "x"
          ? [[full ? gx : h(gx), full ? gy : h(gy)], [String(v.value), h(String(m * read.y))]]
          : [[full ? gx : h(gx), full ? gy : h(gy)], [h(String(m * read.x)), String(v.value)]];
        helpItems.push(unitRatio([cap(headX), cap(headY)], rows, [full ? `× ${m}` : h(`× ${m}`)]));
      }
    }
    return card([text(`You can use this graph to change between ${conv.between}.`), g, askItem(ask), ...helpItems, working(helpItems.length ? 8 : 14), answer]);
  },

  checkTemplate: checkGraphTemplate,
};

const cap = (s: string) => (s.length > 2 && /^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

/** Rules for the graph itself: a readable line that crosses the grid at a sensible slope. */
function lineProblems(v: Pick<ConversionValues, "ctx" | "xPer" | "yPer" | "xSq" | "ySq">): string[] {
  const out: string[] = [];
  const { a, b } = CONVERSIONS[v.ctx];
  const xMax = v.xPer * v.xSq, yMax = v.yPer * v.ySq;
  // The line's height at the right-hand edge, as a share of the grid's height: it leaves through the right edge at
  // least 60% of the way up, or through the top at least 60% of the way along.
  const share = (xMax * b) / (a * yMax);
  if (share < 0.6 || share > 1 / 0.6) out.push("The line crosses the grid at a slope that reads well.");
  const pts = crossings(v);
  if (pts.length < 2) out.push("The line passes through at least two grid crossings.");
  // Four-figure numbers up the axis make a 6-square graph wider than a booklet column (89 mm).
  if (yMax >= 1000 && v.xSq > 5) out.push("A graph with four-figure numbers up its axis is 5 squares across, to fit a column.");
  if (yMax > CONVERSIONS[v.ctx].y.most || xMax > CONVERSIONS[v.ctx].x.most) out.push("The axes stop at believable values.");
  return out;
}

export const A7_CONVERSION = [conversionGraph] as unknown as QuestionFamily<never>[];
