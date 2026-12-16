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
 * £4 = $5 (euros in words in the question: the worksheet font has no € sign; the graph's serif font has it, so the
 * axis says "euros (€)"), 5 kg = 11 pounds, 2 gallons = 9 litres, 2 inches = 5 cm) and every value given or read sits on a 2 mm grid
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

/** `one` is the word for exactly 1 ("1 ounce"). */
type Unit = { title: string; word: string; one: string; money?: string; most: number };
type Conversion = { between: string; x: Unit; y: Unit; a: number; b: number };

const MILES: Unit = { title: "miles", word: "miles", one: "mile", most: 500 };
const KM: Unit = { title: "kilometres", word: "kilometres", one: "kilometre", most: 800 };
/** a units across = b units up. */
export const CONVERSIONS: readonly Conversion[] = [
  { between: "miles and kilometres", x: MILES, y: KM, a: 5, b: 8 },
  { between: "kilometres and miles", x: KM, y: MILES, a: 8, b: 5 },
  // Axis titles are lower case like every other unit; "euros (€)" only on the graph, whose serif font has €.
  { between: "pounds (£) and euros", x: { title: "pounds (£)", word: "pounds", one: "pound", money: "£", most: 1000 }, y: { title: "euros (€)", word: "euros", one: "euro", most: 1200 }, a: 5, b: 6 },
  { between: "British pounds (£) and US dollars ($)", x: { title: "British pounds (£)", word: "pounds", one: "pound", money: "£", most: 1000 }, y: { title: "US dollars ($)", word: "US dollars", one: "US dollar", money: "$", most: 1250 }, a: 4, b: 5 },
  { between: "kilograms and pounds", x: { title: "kilograms", word: "kg", one: "kg", most: 200 }, y: { title: "pounds", word: "pounds", one: "pound", most: 440 }, a: 5, b: 11 },
  { between: "gallons and litres", x: { title: "gallons", word: "gallons", one: "gallon", most: 100 }, y: { title: "litres", word: "litres", one: "litre", most: 450 }, a: 2, b: 9 },
  { between: "inches and centimetres", x: { title: "inches", word: "inches", one: "inch", most: 200 }, y: { title: "centimetres", word: "cm", one: "cm", most: 500 }, a: 2, b: 5 },
  { between: "ounces and grams", x: { title: "ounces", word: "ounces", one: "ounce", most: 200 }, y: { title: "grams", word: "grams", one: "gram", most: 5000 }, a: 5, b: 140 },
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

/** "20 miles", "1 ounce", "£40", "48 euros". */
const amount = (u: Unit, f: Fraction) => (u.money ? money(f, u.money) : `${val(f)} ${f.n === f.d ? u.one : u.word}`);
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
    // A context (each as likely as any other), then a value to give, then a scale that gives it. Picking a scale, a
    // crossing and a multiplier made a few values (32 km, 4 × 8 km) come up far too often; picking among all
    // (context, value) pairs made the context with most values (inches and cm) 37% of level 2 (sign-off reviews,
    // 16 Dec 2026).
    const contexts = CONVERSIONS.map((_, ctx) => ctx).filter((ctx) => optionsFor(ctx, level).values.length > 0);
    if (!contexts.length) return null;
    const ctx = r.pick(contexts);
    const value = r.pick(optionsFor(ctx, level).values);
    return { ...r.pick(optionsFor(ctx, level).scales.get(value)!), value };
  },

  problems: (v, level) => conversionProblems(v, level),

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
    // The reading lines are the answer: on the answers copy only, at every help (sign-off review, 16 Dec 2026).
    objects.push({ kind: "reading", at: { x: read.x, y: read.y }, read: readKind, answerOnly: true });
    const g = graph(axis(v.xSq, v.xPer, conv.x.title), axis(v.ySq, v.yPer, conv.y.title), objects);
    const answer = to.money ? line(moneyNumber(answerValue(v)), "", to.money) : line(val(answerValue(v)), to.word);
    const ask = askText(v);
    const helpItems: Item[] = [];
    if (!beyond(lv)) {
      if (help !== "none") {
        const up = v.given === "x";
        const unit = up ? conv.y : conv.x;
        const small = F((up ? v.yPer : v.xPer), 5);
        helpItems.push(line(unit.money ? money(small, unit.money) : val(small), unit.money ? "" : unit.word, "One small square ="));
      }
    } else {
      const m = v.value / (v.given === "x" ? read.x : read.y);
      // Ratio table headings are words (the tool takes £ but not € or $): Pounds, Euros, US dollars, kg, Miles.
      // "kilometres" makes the table wider than a column: it heads as km.
      const head = (w: string) => (w === "kilometres" ? "km" : w);
      const headX = head(conv.x.word), headY = head(conv.y.word);
      const h = (s: string) => `[${s}]`;
      // The point read from the graph and the multiplier are the pupil's to find: hidden at every help. Full help
      // prints only the value the question states; frame only the headings; none blank paper of the table's size.
      const given = help === "full" ? String(v.value) : h(String(v.value));
      const rows = v.given === "x"
        ? [[h(String(read.x)), h(String(read.y))], [given, h(String(m * read.y))]]
        : [[h(String(read.x)), h(String(read.y))], [h(String(m * read.x)), given]];
      helpItems.push(unitRatio([cap(headX), cap(headY)], rows, [h(`× ${m}`)], help === "none"));
    }
    return card([text(`You can use this graph to change between ${conv.between}.`), g, askItem(ask), ...helpItems, working(helpItems.length ? 8 : 14), answer]);
  },

  checkTemplate: checkGraphTemplate,
};

const cap = (s: string) => (s.length > 2 && /^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

/** Every value rule a question breaks. */
function conversionProblems(v: ConversionValues, level: number): string[] {
  const out = lineProblems(v);
  if (out.length) return out;
  if (v.given !== givenFor(level)) out.push("The value given is on the other axis at this level.");
  const pts = crossings(v), along = v.given === "x" ? (p: { x: number }) => p.x : (p: { y: number }) => p.y;
  if (!Number.isInteger(v.value) || v.value <= 0) out.push("The value given is a positive whole number.");
  if (!beyond(level)) {
    if (!pts.some((p) => along(p as never) === v.value)) out.push("The value given and the answer sit on a grid crossing the line passes through.");
  } else out.push(...beyondProblems(v));
  const ans = answerValue(v), to = v.given === "x" ? C(v).y : C(v).x;
  if (mul(ans, F(10)).d !== 1) out.push("The answer is a whole number or has one decimal place.");
  if ((to.money || to.word === "euros") && ans.d !== 1) out.push("Money answers are whole numbers of pounds, euros or dollars.");
  return out;
}

/** For a context and level: every value that can be given (in order), and the scales that give each one (cached). */
const OPTIONS = new Map<string, { values: number[]; scales: Map<number, Omit<ConversionValues, "value">[]> }>();
function optionsFor(ctx: number, level: number) {
  const id = `${ctx}|${level}`;
  const cached = OPTIONS.get(id);
  if (cached) return cached;
  const given = givenFor(level);
  const scales = new Map<number, Omit<ConversionValues, "value">[]>();
  for (const xPer of PER) for (const yPer of PER) for (const xSq of [5, 6]) for (const ySq of [4, 5, 6]) {
    const s = { ctx, xPer, yPer, xSq, ySq, given };
    if (lineProblems(s).length) continue;
    // Only whole-number values are given: on the graph, a crossing's own value; past it, a multiple of one.
    const values = new Set<number>();
    for (const p of crossings(s)) {
      const along = given === "x" ? p.x : p.y;
      if (!Number.isInteger(along)) continue;
      if (!beyond(level)) values.add(along);
      else for (let m = 2; m <= 12; m++) values.add(m * along);
    }
    for (const value of values) if (!conversionProblems({ ...s, value }, level).length) scales.set(value, [...(scales.get(value) ?? []), s]);
  }
  const out = { values: [...scales.keys()].sort((a, b) => a - b), scales };
  OPTIONS.set(id, out);
  return out;
}

/** Rules for a value past the end of the graph (levels 3 and 4). */
function beyondProblems(v: ConversionValues): string[] {
  const out: string[] = [];
  const along = v.given === "x" ? (p: { x: number }) => p.x : (p: { y: number }) => p.y;
  const end = v.given === "x" ? v.xPer * v.xSq : v.yPer * v.ySq;
  if (v.value <= end) out.push("The value given is past the end of the axis.");
  const p = basePoint(v);
  if (!p) out.push("A point on the graph scales exactly to the value given.");
  const from = v.given === "x" ? C(v).x : C(v).y;
  if (v.value > from.most) out.push("The value given is believable.");
  if (p && v.value / along(p as never) > 12) out.push("The multiplier is at most 12.");
  if (v.value % 5 && v.value > 100) out.push("A value given over 100 is a multiple of 5.");
  if (answerValue(v).d !== 1) out.push("Past the graph, the answer is a whole number.");
  return out;
}

/** Rules for the graph itself: a readable line that crosses the grid at a sensible slope. */
function lineProblems(v: Pick<ConversionValues, "ctx" | "xPer" | "yPer" | "xSq" | "ySq">): string[] {
  const out: string[] = [];
  const { a, b } = CONVERSIONS[v.ctx];
  const xMax = v.xPer * v.xSq, yMax = v.yPer * v.ySq;
  // The line's height at the right-hand edge, as a share of the grid's height: it leaves through the right edge at
  // least 85% of the way up, or through the top at least 85% of the way along, so it runs to near the top-right
  // corner as the Edexcel graphs do and leaves no big empty stretch of grid (sign-off review, 16 Dec 2026).
  const share = (xMax * b) / (a * yMax);
  if (share < 0.85 || share > 1 / 0.85) out.push("The line runs to near the top-right corner of the grid.");
  const pts = crossings(v);
  if (pts.length < 2) out.push("The line passes through at least two grid crossings.");
  // Four-figure numbers up the axis make a 6-square graph wider than a booklet column (89 mm).
  if (yMax >= 1000 && v.xSq > 5) out.push("A graph with four-figure numbers up its axis is 5 squares across, to fit a column.");
  // Four-figure numbers on 1 cm lines across touch at print size.
  if (xMax >= 1000) out.push("The numbers across have at most three figures, so they do not touch.");
  if (yMax > CONVERSIONS[v.ctx].y.most || xMax > CONVERSIONS[v.ctx].x.most) out.push("The axes stop at believable values.");
  return out;
}

export const A7_CONVERSION = [conversionGraph] as unknown as QuestionFamily<never>[];
