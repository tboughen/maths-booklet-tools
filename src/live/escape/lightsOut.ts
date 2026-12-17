/**
 * Lights Out at the North Pole (Tim, 16 December 2026): a Christmas escape room for Year 11 Higher on the June 2026
 * 3H paper's topics, played on one classroom touch board. Pip the elf blew the North Pole fuse; every correct answer
 * switches on one team's fairy light in one of four buildings, and when every light is on the class launches Santa's
 * sleigh.
 *
 * Every question comes from a question-engine family (docs/content/QUESTION-ENGINE.md): the family makes the numbers
 * and works out the answer two ways; this file only puts the numbers in Christmas words and names the answers Pip's
 * mistakes would give. A class code and the team's place make every team's Case File, so the board and the printed
 * Case Files always agree. Team answers to the same question are all different (and far enough apart that the board
 * can tell them apart), and never equal to one of Pip's mistakes.
 */
import { makeQuestion, type QuestionFamily } from "../../../packages/resource-core/src/engine/family";
import { div, frac, mul, type Fraction } from "../../../packages/resource-core/src/engine/fraction";
import { calculate3sf, displayFigures, shown, sigFigSum, sigFigValue, toPlaces, type SigFigValues } from "../../../packages/resource-core/src/families/np10-sig-figs";
import { reciprocal, type ReciprocalValues } from "../../../packages/resource-core/src/families/np9-reciprocal";
import { volumeUnits, type VolumeUnitValues } from "../../../packages/resource-core/src/families/gm6-volume-units";
import { groupedMean, groupedMeanFamily, running, cfBetween, cfIqr, iqrEnvelope, quartileEnds, type CumulativeValues, type GroupedMeanValues, type IqrValues } from "../../../packages/resource-core/src/families/sp-grouped-cumulative";
import { convertUnits, type ConvertValues } from "../../../packages/resource-core/src/families/np17-review-measures";
import { densityMassA, densityTwo, formulaChange, formulaFactor, formulaWay, type DensityTwoValues, type FormulaChangeValues } from "../../../packages/resource-core/src/families/np17-multipliers-density";
import { CONTEXTS_ALL, inverseContext, type ModelValues } from "../../../packages/resource-core/src/families/np17-proportion-equations";
import { distanceOf, distancePoints, type DistanceValues } from "../../../packages/resource-core/src/families/gm10-distance";
import { reversePercent, reverseNewPence, type ReverseValues } from "../../../packages/resource-core/src/families/np13-reverse-percent";
import { dec } from "../../../packages/resource-core/src/families/np17-review-helpers";
import { apexOf, compareDiscounts, discountPrices, independentTree, isoscelesRatio, multiplyDividePowers, powersOf, temperatureChange, type DiscountValues, type IsoValues, type PowersValues, type TempValues, type TreeValues } from "../../../packages/resource-core/src/families/mock-3f-families";
import { MINUS, money } from "../../../packages/resource-core/src/families/retrieval-helpers";
import type { Envelope as ChartEnvelope } from "../../../packages/chart-core/src/index";

export const TEAMS = [
  { name: "Holly", colour: "#e03a3e" }, { name: "Tinsel", colour: "#ffd35a" }, { name: "Sprout", colour: "#4cc27a" }, { name: "Pudding", colour: "#b0662f" },
  { name: "Cracker", colour: "#ff8a3d" }, { name: "Robin", colour: "#d94a7a" }, { name: "Snowflake", colour: "#8fd3ff" }, { name: "Mistletoe", colour: "#e8f0e0" },
  { name: "Bauble", colour: "#b36bff" }, { name: "Reindeer", colour: "#c48a5a" }, { name: "Gingerbread", colour: "#d9a066" }, { name: "Icicle", colour: "#bfe9ff" },
  { name: "Stocking", colour: "#ff5c5c" }, { name: "Candle", colour: "#f6e05e" }, { name: "Snowman", colour: "#ffffff" }, { name: "Star", colour: "#ffb347" },
] as const;
export const MAX_TEAMS = TEAMS.length;
export const ROOMS = ["The Wrapping Workshop", "The Mince Pie Bakery", "The Reindeer Stables", "The Star Observatory"] as const;
export const DEFAULT_CODE = "LIGHTS-2026";

/** A piece of a Case File: booklet markup (*t* italic, {a/b} stacked, ^2 a power). */
export type Block =
  | { kind: "p"; text: string }
  | { kind: "big"; text: string }
  | { kind: "pip"; text: string }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "graph"; envelope: ChartEnvelope }
  | { kind: "dots" };
export type Pip = { value: number; why: string };
export type Made = {
  /** The answer as the answers sheet writes it. */
  answer: string;
  value: number;
  /** Typed answers within this much of the value are correct. */
  tol: number;
  pips: Pip[];
  blocks: Block[];
  /** The working, for the answers sheet. */
  show: string;
  /** Percy the penguin's support on the Case File: a tip on the mistake to avoid, and steps with blanks (___). */
  help: { tip: string; steps: string[] };
  ref: { family: string; level: number; seed: string };
};
type Spec<V> = {
  n: number;
  room: number;
  topic: string;
  /** The June 2026 3H question it shadows. */
  paper: string;
  family: QuestionFamily<V>;
  level: number;
  /** Working space on the Case File, mm. */
  space: number;
  /** Typed answers are compared without their sign. */
  unsigned?: boolean;
  /** Values this question cannot use (beyond the family's own rules), e.g. a context. */
  usable?: (v: V) => boolean;
  make(v: V): Omit<Made, "ref">;
};

const F = (n: number, d = 1) => frac(n, d);
const num = (f: Fraction) => f.n / f.d;
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
/** Half of the last place of a 3 s.f. answer. */
const halfPlace = (x: number) => 0.5 * 10 ** (Math.floor(Math.log10(Math.abs(x))) - 2);

/** The board's reading of an answer as the families write it ("45 000 mm³", "£90", "{4/3}", "60%"). */
export function answerValue(s: string): number {
  const t = s.replace(/[\s\u00a0£%]/g, "").replace(/−/g, "-").replace(/(m\/s|cm³|mm³|m³|minutes|days|g)$/, "");
  const f = /^\{(-?[\d.]+)\/([\d.]+)\}$/.exec(t);
  return f ? Number(f[1]) / Number(f[2]) : Number(t);
}

/** What a team types: a number, a decimal or a fraction a/b; pounds, commas, spaces and % are ignored. NaN if not. */
export function typedValue(s: string): number {
  const v = s.replace(/[£,\s\u00a0%]/g, "").replace(/−/g, "-");
  if (/^-?\d*\.?\d+\/-?\d*\.?\d+$/.test(v)) {
    const [a, b] = v.split("/").map(Number);
    return b ? a / b : NaN;
  }
  return /^-?\d*\.?\d+$/.test(v) ? Number(v) : NaN;
}

const s3 = (x: number) => x.toPrecision(3);
/** A question's spec, kept with its family's own value type while it is written. */
const spec = <V,>(s: Spec<V>) => s as unknown as Spec<unknown>;
const HIGHER: Spec<unknown>[] = [
  spec<SigFigValues>({
    n: 1, room: 0, topic: "Calculate, then round to 3 significant figures", paper: "1", family: calculate3sf, level: 2, space: 18,
    make(v: SigFigValues) {
      const q = sigFigValue(v), answer = calculate3sf.answer(v);
      const display = displayFigures(q);
      // Level 2 answers are from 10 to 100, so 3 significant figures are the display's first 4 characters.
      const cut = display.slice(0, 4);
      const pips: Pip[] = [
        { value: Number(toPlaces(q, 3)), why: "that is 3 decimal places. Count 3 significant figures from the first digit that is not zero" },
        { value: Number(toPlaces(q, 2)), why: "that is 2 decimal places, not 3 significant figures" },
        { value: Number(cut), why: "you cut the number off. Look at the next figure: 5 or more rounds up" },
      ];
      return {
        answer, value: Number(answer), tol: 0, pips,
        blocks: [
          { kind: "p", text: "The wrapping machine’s label shows this calculation." },
          { kind: "big", text: sigFigSum(v) },
          { kind: "p", text: "(a) Work out the value. Write down all the figures on your calculator display." },
          { kind: "dots" },
          { kind: "p", text: "(b) Write your answer to part (a) correct to 3 significant figures." },
        ],
        help: { tip: "Pip rounded to decimal places. Significant figures count from the first digit that is not zero.", steps: [`Top: ${shown(v.a, 2)} + ${shown(v.b, 1)}² = ___`, `Bottom: ${shown(v.c, 1)} − ${shown(v.d, 1)} = ___`, "Top ÷ bottom = ___ (write every figure)", "Ring the first 3 significant figures. The next figure decides: 5 or more rounds up."] },
        show: `${display}… → ${answer}`,
      };
    },
  }),
  spec<ReciprocalValues>({
    n: 2, room: 0, topic: "The reciprocal of a decimal", paper: "3a", family: reciprocal, level: 3, space: 20,
    make(v: ReciprocalValues) {
      const x = dec(F(v.n, v.d)), answer = reciprocal.answer(v);
      const dropped = Number(x.replace(/[\s\u00a0]/g, "").replace(".", "").replace(/^0+/, ""));
      return {
        answer, value: answerValue(answer), tol: 0,
        pips: [
          { value: dropped, why: `the reciprocal of ${x} is 1 ÷ ${x}. You can’t just drop the zero and the point` },
          { value: -num(F(v.n, v.d)), why: "the reciprocal is 1 divided by the number, not its negative" },
          { value: num(F(v.n, v.d)), why: "the reciprocal is 1 ÷ the number" },
        ],
        blocks: [
          { kind: "pip", text: `“The reciprocal of ${x} is ${dropped}. You just drop the zero and the point!”` },
          { kind: "p", text: `Is Pip correct? Write down the reciprocal of ${x}. Give your answer as a decimal.` },
        ],
        help: { tip: "The reciprocal of a number is 1 ÷ the number. A number times its reciprocal is always 1.", steps: [`1 ÷ ${x} = ___`, `Check: ${x} × ___ = 1`] },
        show: `1 ÷ ${x} = ${answer}`,
      };
    },
  }),
  spec<VolumeUnitValues>({
    n: 3, room: 0, topic: "cm³ to mm³", paper: "6a", family: volumeUnits, level: 1, space: 20,
    make(v: VolumeUnitValues) {
      const x = dec(F(v.x, 10)), answer = volumeUnits.answer(v), value = answerValue(answer);
      return {
        answer, value, tol: 0,
        pips: [
          { value: value / 100, why: "1 cm³ is a cube 10 mm long, 10 mm wide and 10 mm high, so 1 cm³ = 1000 mm³, not 10 mm³" },
          { value: value / 10, why: "1 cm³ = 10 × 10 × 10 = 1000 mm³, not 100 mm³" },
        ],
        blocks: [
          { kind: "pip", text: `“I poured ${x} cm³ of glitter into the tank. That’s ${dec(F(v.x, 1))} mm³, because there are 10 mm in a cm.”` },
          { kind: "p", text: `The glitter tank reads in mm³. Change ${x} cm³ into mm³.` },
        ],
        help: { tip: "Picture a 1 cm cube: it is 10 mm long, 10 mm wide and 10 mm high.", steps: ["1 cm³ = 10 × 10 × 10 = ___ mm³", `${x} cm³ = ${x} × ___ = ___ mm³`] },
        show: `${x} × 1000 = ${answer}`,
      };
    },
  }),
  spec<GroupedMeanValues>({
    n: 4, room: 1, topic: "Estimate a mean from a grouped table", paper: "4", family: groupedMeanFamily, level: 1, space: 30,
    make(v: GroupedMeanValues) {
      const n = v.f.reduce((a, b) => a + b, 0), mean = groupedMean(v), total = num(mul(mean, F(n)));
      const at = (shift: number) => v.f.reduce((s, f, i) => s + f * (v.start + (i + 0.5) * v.width + shift), 0) / n;
      return {
        answer: dec(mean), value: num(mean), tol: 0,
        pips: [
          { value: r6(total / 5), why: `divide by the ${n} elves, not by the 5 groups` },
          { value: r6(at(v.width / 2)), why: "use the midpoint of each group, not the top of it" },
          { value: r6(at(-v.width / 2)), why: "use the midpoint of each group, not the bottom of it" },
        ],
        blocks: [
          { kind: "p", text: `The bakery timed ${n} elves icing a gingerbread house.` },
          { kind: "table", columns: ["Time (*t* minutes)", "Frequency", "Midpoint", "Midpoint × frequency"], rows: v.f.map((f, i) => [`${v.start + i * v.width} < *t* ≤ ${v.start + (i + 1) * v.width}`, String(f), "", ""]) },
          { kind: "p", text: "Work out an estimate for the mean time." },
        ],
        help: { tip: "Use the middle of each group. Then divide by the number of elves, not the number of groups.", steps: ["Fill in the midpoint and midpoint × frequency columns of the table.", "Add up the midpoint × frequency column: ___", `___ ÷ ${n} = ___ minutes`] },
        show: `Σfx = ${total}; ${total} ÷ ${n} = ${dec(mean)} minutes`,
      };
    },
  }),
  spec<CumulativeValues>({
    n: 5, room: 1, topic: "Read a cumulative frequency table", paper: "10a", family: cfBetween, level: 2, space: 18,
    make(v: CumulativeValues) {
      const cf = running(v.f), ans = cf[v.hi] - cf[v.lo], total = cf.slice(v.lo, v.hi + 1).reduce((a, b) => a + b, 0);
      const end = (i: number) => v.start + (i + 1) * v.width;
      return {
        answer: String(ans), value: ans, tol: 0,
        pips: [
          { value: cf[v.hi], why: `${cf[v.hi]} trays took ${end(v.hi)} minutes or less. Take away the ones that took ${end(v.lo)} minutes or less` },
          { value: total, why: "cumulative frequencies are running totals, so you can’t add them together" },
        ],
        blocks: [
          { kind: "p", text: `${cf[cf.length - 1]} trays of mince pies were baked. The table shows how long they took.` },
          { kind: "table", columns: ["Time (*t* minutes)", "Cumulative frequency"], rows: cf.map((c, i) => [`${v.start} < *t* ≤ ${end(i)}`, String(c)]) },
          { kind: "pip", text: `“${total} trays took more than ${end(v.lo)} minutes and at most ${end(v.hi)} minutes, because ${cf.slice(v.lo, v.hi + 1).join(" + ")} = ${total}.”` },
          { kind: "p", text: `Pip is wrong. How many trays took more than ${end(v.lo)} minutes and at most ${end(v.hi)} minutes?` },
        ],
        help: { tip: "A cumulative frequency is a running total: how many took that long or less.", steps: [`Took ${end(v.hi)} minutes or less: ___ trays`, `Took ${end(v.lo)} minutes or less: ___ trays`, "Take one from the other: ___ − ___ = ___"] },
        show: `${cf[v.hi]} − ${cf[v.lo]} = ${ans}`,
      };
    },
  }),
  spec<IqrValues>({
    n: 6, room: 1, topic: "Interquartile range from a cumulative frequency graph", paper: "10b", family: cfIqr, level: 1, space: 14,
    make(v: IqrValues) {
      const [i, j] = quartileEnds(v), lq = v.start + (i + 1) * v.width, uq = v.start + (j + 1) * v.width, n = v.f.reduce((a, b) => a + b, 0);
      return {
        answer: String(uq - lq), value: uq - lq, tol: v.width / 10,
        pips: [
          { value: uq, why: `that is the upper quartile. Take away the lower quartile` },
          { value: lq, why: `that is the lower quartile. The interquartile range is the upper quartile − the lower quartile` },
          { value: v.f.length * v.width, why: `that is the range. Read the quartiles across from ${n / 4} and ${(3 * n) / 4}` },
        ],
        blocks: [
          { kind: "p", text: `The cumulative frequency graph shows how long ${n} gingerbread elves took to cool.` },
          { kind: "graph", envelope: iqrEnvelope(v, "Cooling time (t minutes)") },
          { kind: "p", text: "Use the graph to find an estimate for the interquartile range of the cooling times." },
        ],
        help: { tip: "Go across from a quarter and from three quarters of the way up, then down to the time axis.", steps: [`${n} ÷ 4 = ___, so the lower quartile = ___ minutes`, `3 × ${n} ÷ 4 = ___, so the upper quartile = ___ minutes`, "Interquartile range = upper quartile − lower quartile = ___"] },
        show: `LQ ${lq} (at ${n / 4}), UQ ${uq} (at ${(3 * n) / 4}): IQR ${uq - lq} minutes (accept ±${v.width / 10})`,
      };
    },
  }),
  spec<ConvertValues>({
    n: 7, room: 2, topic: "km/h to m/s", paper: "6b", family: convertUnits, level: 3, space: 24,
    make(v: ConvertValues) {
      const ms = F(v.v, 10), kmh = mul(ms, F(18, 5)), k = num(kmh);
      return {
        answer: dec(ms), value: num(ms), tol: 0,
        pips: [
          { value: r6(k * 3.6), why: "km/h to m/s is × 1000 then ÷ 3600: that is ÷ 3.6, not × 3.6" },
          { value: r6((k * 1000) / 60), why: "there are 3600 seconds in an hour, not 60" },
          { value: r6(k / 60), why: "change the km to m (× 1000) and the hours to seconds (÷ 3600)" },
        ],
        blocks: [
          { kind: "p", text: `Rudolph’s speedometer says ${dec(kmh)} km/h. The sleigh manual uses metres per second.` },
          { kind: "p", text: `Change ${dec(kmh)} km/h into m/s.` },
        ],
        help: { tip: "Ratio table: km into metres first, then bring the hour down to 1 second.", steps: [`${dec(kmh)} km in 1 hour = ___ m in 3600 seconds`, "÷ 3600 both sides: ___ m in 1 second"] },
        show: `${dec(kmh)} × 1000 ÷ 3600 = ${dec(ms)} m/s`,
      };
    },
  }),
  spec<DensityTwoValues>({
    n: 8, room: 2, topic: "Density with two objects", paper: "5", family: densityTwo, level: 2, space: 34,
    make(v: DensityTwoValues) {
      const mass = densityMassA(v), answer = densityTwo.answer(v), value = answerValue(answer), db = num(F(v.db, 100));
      return {
        answer, value, tol: 0,
        pips: [
          { value: r6(num(mass) / db), why: `the bell’s mass is ${v.k} times the reindeer’s, so divide the mass by ${v.k} first` },
          { value: r6((num(mass) * v.k) / db), why: `the reindeer is lighter: divide the bell’s mass by ${v.k}, don’t multiply` },
          { value: r6((num(mass) / v.k) * db), why: "volume = mass ÷ density, not mass × density" },
        ],
        blocks: [
          { kind: "p", text: `A solid gold sleigh bell has a volume of ${v.va} cm³. The density of the bell is ${dec(F(v.da, 10))} g/cm³.` },
          { kind: "p", text: `A solid wooden toy reindeer has a density of ${dec(F(v.db, 100))} g/cm³.` },
          { kind: "big", text: `mass of bell = ${v.k} × mass of toy reindeer` },
          { kind: "p", text: "Work out the volume of the toy reindeer." },
        ],
        help: { tip: "Mass = density × volume. Find both masses before any volume.", steps: [`Mass of bell = ${v.va} × ${dec(F(v.da, 10))} = ___ g`, `Mass of toy reindeer = ___ ÷ ${v.k} = ___ g`, `Volume of toy reindeer = mass ÷ density = ___ ÷ ${dec(F(v.db, 100))} = ___ cm³`] },
        show: `${v.va} × ${dec(F(v.da, 10))} = ${dec(mass)} g; ÷ ${v.k} = ${dec(div(mass, F(v.k)))} g; ÷ ${dec(F(v.db, 100))} = ${answer}`,
      };
    },
  }),
  spec<ModelValues>({
    n: 9, room: 2, topic: "Inverse proportion", paper: "12", family: inverseContext, level: 1, space: 30,
    usable: (v: ModelValues) => !!CONTEXTS_ALL[v.ctx]?.count && Number.isInteger(v.x0) && Number.isInteger(v.g) && v.g !== v.x0,
    make(v: ModelValues) {
      const y0 = div(v.k, F(v.x0)), y = div(v.k, F(v.g));
      return {
        answer: dec(y), value: num(y), tol: 0,
        pips: [
          { value: r6((num(y0) * v.g) / v.x0), why: "more reindeer eat the hay faster, so the time goes down. This is inverse proportion, not direct" },
          { value: num(y0), why: `the time changes when the number of reindeer changes: t = ${dec(v.k)} ÷ n` },
        ],
        blocks: [
          { kind: "p", text: "The time, *t* minutes, that *n* reindeer take to eat a bale of hay is inversely proportional to *n*." },
          { kind: "p", text: `When *n* = ${v.x0}, *t* = ${dec(y0)}.` },
          { kind: "p", text: `How many minutes do ${v.g} reindeer take to eat a bale of hay?` },
        ],
        help: { tip: "Inverse proportion: t = k ÷ n. More reindeer means less time.", steps: [`k = ${v.x0} × ${dec(y0)} = ___`, `t = k ÷ ${v.g} = ___ ÷ ${v.g} = ___ minutes`] },
        show: `t = ${dec(v.k)} ÷ n, so ${dec(v.k)} ÷ ${v.g} = ${dec(y)} minutes`,
      };
    },
  }),
  spec<DistanceValues>({
    n: 10, room: 3, topic: "Circle from the ends of a diameter", paper: "8", family: distancePoints, level: 2, space: 40,
    make(v: DistanceValues) {
      const d = distanceOf(v), answer = distancePoints.answer(v);
      return {
        answer, value: Number(answer), tol: halfPlace(Number(answer)),
        pips: [
          { value: Number(s3(2 * Math.PI * d)), why: "the circumference is π × the diameter. AB is the diameter, not the radius" },
          { value: Number(s3(Math.PI * d * d)), why: "remember the square root in Pythagoras before you multiply by π" },
          { value: Number(s3((Math.PI * d * d) / 4)), why: "that is the area. The circumference is π × the diameter" },
          { value: Number(s3(d)), why: "that is the diameter. Multiply it by π for the circumference" },
        ],
        blocks: [
          { kind: "p", text: "On the star map, the Bauble Nebula is a circle. Stars A and B are at the ends of a diameter." },
          { kind: "p", text: `A is the point (${v.x1}, ${v.y1}) and B is the point (${v.x2}, ${v.y2}).` },
          { kind: "p", text: "Work out the circumference of the Bauble Nebula. Give your answer correct to 3 significant figures." },
        ],
        help: { tip: "AB is the diameter. Find it with Pythagoras, then circumference = π × diameter.", steps: ["Across from A to B: ___     Up or down from A to B: ___", "AB² = ___² + ___² = ___, so AB = ___", "Circumference = π × ___ = ___ (3 significant figures)"] },
        show: `AB = √(${(v.x2 - v.x1) ** 2} + ${(v.y2 - v.y1) ** 2}) = ${d.toFixed(4)}…; π × AB = ${(Math.PI * d).toFixed(4)}… → ${answer}`,
      };
    },
  }),
  spec<ReverseValues>({
    n: 11, room: 3, topic: "Reverse percentage", paper: "7", family: reversePercent, level: 1, space: 30,
    make(v: ReverseValues) {
      const now = reverseNewPence(v) / 100, nowText = money(reverseNewPence(v));
      return {
        answer: `£${v.pounds}`, value: v.pounds, tol: 0,
        pips: [
          { value: r6(Math.round(now * (100 + v.p)) / 100), why: `the ${v.p}% came off the price before the sale, so ${nowText} is ${100 - v.p}% of it. Divide by ${(100 - v.p) / 100}` },
          { value: r6((now * 100) / v.p), why: `${nowText} is ${100 - v.p}% of the price, not ${v.p}%` },
        ],
        blocks: [
          { kind: "p", text: `The observatory shop has ${v.p}% off everything on Christmas Eve.` },
          { kind: "p", text: `A star-shaped telescope cover costs ${nowText} in the sale.` },
          { kind: "pip", text: `“Easy! Just add ${v.p}% back on to get the price before the sale.”` },
          { kind: "p", text: "Work out the price of the telescope cover before the sale." },
        ],
        help: { tip: `The sale price is (100 − ${v.p})% of the price before. Never add ${v.p}% back on.`, steps: [`${nowText} is ___% of the price before the sale`, "Multiplier = ___", `Price before = ${nowText} ÷ ___ = £___`] },
        show: `${nowText} ÷ ${(100 - v.p) / 100} = £${v.pounds}`,
      };
    },
  }),
  spec<FormulaChangeValues>({
    n: 12, room: 3, topic: "Percentage change with multipliers", paper: "11", family: formulaChange, level: 2, space: 40, unsigned: true,
    make(v: FormulaChangeValues) {
      const answer = formulaChange.answer(v), m = num(formulaFactor(v));
      const said = (n: number) => `${n > 0 ? "increases" : "decreases"} by ${Math.abs(n)}%`;
      const unsquared = Math.round(Math.abs((1 + v.a / 100) / (1 + v.b / 100) - 1) * 1000) / 10;
      return {
        answer, value: answerValue(answer), tol: 0,
        pips: [
          { value: Math.abs(2 * v.a - v.b), why: "you can’t add or take away percentages. Multiply the multipliers" },
          { value: Math.abs(v.a - v.b), why: "you can’t add or take away percentages. Use multipliers" },
          { value: unsquared, why: "the starlight is squared, so its multiplier is squared too" },
        ],
        blocks: [
          { kind: "p", text: "The brightness, *S*, of a star is given by the formula" },
          { kind: "big", text: "*S* = {*L*^2/*c*}" },
          { kind: "p", text: "where *L* is the starlight and *c* is the cloud." },
          { kind: "p", text: `The value of *L* ${said(v.a)}. The value of *c* ${said(v.b)}.` },
          { kind: "p", text: `Work out the percentage ${formulaWay(v)} in the value of *S*.` },
        ],
        help: { tip: "Use multipliers; never add percentages. L is squared, so its multiplier is squared too.", steps: ["Multiplier for L: ___, so L² is multiplied by ___² = ___", "Multiplier for c: ___", "S is multiplied by ___ ÷ ___ = ___", `Percentage ${formulaWay(v)}: ___%`] },
        show: `${(1 + v.a / 100).toString()}² ÷ ${(1 + v.b / 100).toString()} = ${r6(m)}: a ${answer} ${formulaWay(v)}`,
      };
    },
  }),
];
/** A Higher question in another place: the Foundation tier shares the crossover questions (3F Q21 to 28 = 3H Q1 to 8). */
const moved = (n: number, place: { n: number; room: number; paper: string }, words: [string, string][] = []): Spec<unknown> => {
  const h = HIGHER[n - 1];
  const say = (t: string) => words.reduce((x, [from, to]) => x.split(from).join(to), t);
  return {
    ...h, ...place,
    make: (v: unknown) => {
      const m = h.make(v);
      return { ...m, blocks: m.blocks.map((b) => ("text" in b ? { ...b, text: say(b.text) } : b)) };
    },
  };
};
const FOUNDATION: Spec<unknown>[] = [
  moved(2, { n: 1, room: 0, paper: "23a" }),
  spec<PowersValues>({
    n: 2, room: 0, topic: "Multiply and divide powers", paper: "23b, 23c", family: multiplyDividePowers, level: 1, space: 14,
    make(v: PowersValues) {
      const k = powersOf(v), sum = `${v.base}^${v.a} × ${v.base}^${v.b} ÷ ${v.base}^${v.c}`;
      return {
        answer: `${v.base}^${k}`, value: k, tol: 0,
        pips: [
          { value: v.a * v.b - v.c, why: `when you multiply powers of the same number you add the powers: ${v.a} + ${v.b}, not ${v.a} × ${v.b}` },
          { value: v.a + v.b + v.c, why: `dividing takes the power away: − ${v.c}, not + ${v.c}` },
          ...(Number.isInteger((v.a * v.b) / v.c) ? [{ value: (v.a * v.b) / v.c, why: "add the powers to multiply and take away to divide; don’t multiply and divide the powers" }] : []),
        ],
        blocks: [
          { kind: "p", text: `The ribbon machine’s counter shows the number of metres of ribbon as ${sum}.` },
          { kind: "big", text: sum },
          { kind: "p", text: `Write this as a single power of ${v.base}. On the board, type just the power.` },
        ],
        help: { tip: "Multiplying powers of the same number: add the powers. Dividing: take the powers away.", steps: [`${v.base}^${v.a} × ${v.base}^${v.b} = ${v.base} to the power ${v.a} + ${v.b} = ___`, `Then ÷ ${v.base}^${v.c}: ___ − ${v.c} = ___`, `So the answer is ${v.base} to the power ___`] },
        show: `${v.a} + ${v.b} − ${v.c} = ${k}, so ${v.base}^${k}`,
      };
    },
  }),
  moved(3, { n: 3, room: 0, paper: "26a" }),
  spec<DiscountValues>({
    n: 4, room: 1, topic: "Compare a fraction off with a percentage off", paper: "18", family: compareDiscounts, level: 1, space: 22,
    make(v: DiscountValues) {
      const s = discountPrices(v), answer = compareDiscounts.answer(v);
      return {
        answer, value: Math.min(s.a, s.b) / 100, tol: 0,
        pips: [
          { value: Math.max(s.a, s.b) / 100, why: "that is the dearer sale price. Compare both prices after the money comes off and pick the cheaper" },
          { value: v.a / v.d, why: "that is the money off, not the price you pay. Take it away from the price" },
          { value: (v.b * v.p) / 100, why: "that is the money off, not the price you pay. Take it away from the price" },
          { value: Math.min(v.a, v.b), why: "the cheaper price before the sale is not always cheaper after it. Work out both sale prices" },
        ],
        blocks: [
          { kind: "p", text: "Mrs Claus wants a new giant mince pie tin. Two shops have a Christmas sale." },
          { kind: "table", columns: ["Shop", "Price", "Sale"], rows: [["The Bakery Shop", `£${v.a}`, `{1/${v.d}} off`], ["The Pie Palace", `£${v.b}`, `${v.p}% off`]] },
          { kind: "p", text: "Which shop is cheaper in the sale? Write down the cheaper sale price." },
        ],
        help: { tip: "Work out each price after the money comes off. Compare the prices you pay, not the money off.", steps: [`The Bakery Shop: £${v.a} ÷ ${v.d} = £___ off, so £${v.a} − £___ = £___`, `The Pie Palace: ${v.p}% of £${v.b} = £___ off, so £${v.b} − £___ = £___`, "The cheaper sale price is £___"] },
        show: `Bakery Shop ${money(s.a)}, Pie Palace ${money(s.b)}: ${answer}`,
      };
    },
  }),
  moved(11, { n: 5, room: 1, paper: "27" }, [["The observatory shop", "The bakery shop"], ["A star-shaped telescope cover", "A giant Christmas cake"], ["the telescope cover", "the Christmas cake"]]),
  moved(4, { n: 6, room: 1, paper: "24" }),
  moved(7, { n: 7, room: 2, paper: "26b" }),
  moved(8, { n: 8, room: 2, paper: "25" }),
  spec<TempValues>({
    n: 9, room: 2, topic: "A temperature change across zero", paper: "9b", family: temperatureChange, level: 1, space: 12,
    make(v: TempValues) {
      const rise = v.high - v.low, low = `${MINUS}${-v.low}`;
      return {
        answer: String(rise), value: rise, tol: 0,
        pips: [
          { value: Math.abs(v.high + v.low), why: `you took ${-v.low} away from ${v.high}. Count up from ${low} °C to 0 °C first, then on to ${v.high} °C` },
          { value: v.high + v.low, why: `count up from ${low} °C to 0 °C, then on to ${v.high} °C: the rise is never negative` },
        ],
        blocks: [
          { kind: "p", text: `The thermometer by the reindeer’s water trough read ${low} °C at 6 am. By noon it read ${v.high} °C.` },
          { kind: "p", text: "By how many degrees did the temperature rise?" },
        ],
        help: { tip: "Count up to 0 first, then carry on up. A number line helps.", steps: [`From ${low} °C up to 0 °C: ___ degrees`, `From 0 °C up to ${v.high} °C: ___ degrees`, "Total rise: ___ + ___ = ___ degrees"] },
        show: `${-v.low} up to 0, then ${v.high} more: ${rise} degrees`,
      };
    },
  }),
  spec<TreeValues>({
    n: 10, room: 3, topic: "Both of two independent events", paper: "29b", family: independentTree, level: 1, space: 30,
    make(v: TreeValues) {
      const p = dec(F(v.p, 10)), q = dec(F(v.q, 10)), answer = independentTree.answer(v);
      return {
        answer, value: answerValue(answer), tol: 0,
        pips: [
          { value: (v.p + v.q) / 10, why: "for both to happen, multiply along the branches. Don’t add" },
          { value: ((10 - v.p) * (10 - v.q)) / 100, why: "that is the chance that neither telescope sees one. Use the ‘sees’ branches" },
        ],
        blocks: [
          { kind: "p", text: "Two telescopes look out for a shooting star tonight. They work independently." },
          { kind: "table", columns: ["Telescope", "Probability it sees a shooting star"], rows: [["Big Bertha", p], ["Little Twinkle", q]] },
          { kind: "p", text: "Work out the probability that both telescopes see a shooting star. Give your answer as a decimal." },
        ],
        help: { tip: "Draw a probability tree. For both, multiply along the branches.", steps: [`Big Bertha: sees ${p}, misses ___`, `Little Twinkle: sees ${q}, misses ___`, `Both see one: ${p} × ${q} = ___`] },
        show: `${p} × ${q} = ${answer}`,
      };
    },
  }),
  spec<IsoValues>({
    n: 11, room: 3, topic: "Isosceles triangle angles from a ratio", paper: "19", family: isoscelesRatio, level: 1, space: 22,
    make(v: IsoValues) {
      const apex = apexOf(v);
      return {
        answer: `${apex}°`, value: apex, tol: 0,
        pips: [
          { value: r6((180 * v.m) / (v.m + v.n)), why: `AB = AC, so angles ABC and ACB are equal: there are ${v.m} + ${v.n} + ${v.n} parts, not ${v.m} + ${v.n}` },
          { value: (180 * v.n) / (v.m + 2 * v.n), why: "that is angle ABC. The question asks for angle BAC" },
        ],
        blocks: [
          { kind: "p", text: "The observatory roof frame is an isosceles triangle ABC, with AB = AC." },
          { kind: "big", text: `angle BAC : angle ABC = ${v.m} : ${v.n}` },
          { kind: "p", text: "Work out the size of angle BAC." },
        ],
        help: { tip: "AB = AC, so angles ABC and ACB are equal. Three angles share 180°.", steps: [`Parts: ${v.m} + ${v.n} + ${v.n} = ___`, "One part = 180 ÷ ___ = ___°", `Angle BAC = ${v.m} × ___ = ___°`] },
        show: `${v.m} + ${v.n} + ${v.n} = ${v.m + 2 * v.n} parts; 180 ÷ ${v.m + 2 * v.n} = ${180 / (v.m + 2 * v.n)}; × ${v.m} = ${apex}°`,
      };
    },
  }),
  moved(10, { n: 12, room: 3, paper: "28" }),
];

export type Tier = "higher" | "foundation";
export const TIERS: Record<Tier, { name: string; paper: string }> = {
  higher: { name: "Higher tier", paper: "June 2026 Paper 3 (Higher)" },
  foundation: { name: "Foundation tier", paper: "June 2026 Paper 3 (Foundation)" },
};
const SETS: Record<Tier, Spec<unknown>[]> = { higher: HIGHER, foundation: FOUNDATION };
const questionsOf = (tier: Tier) => SETS[tier];
export const escapeQuestions = (tier: Tier) => questionsOf(tier).map(({ n, room, topic, paper, family, level, space, unsigned }) => ({ n, room, topic, paper, family: family.id, level, space, unsigned: !!unsigned }));
export const ESCAPE_QUESTIONS = escapeQuestions("higher");
export const ROOM_QUESTIONS = ROOMS.map((_, r) => HIGHER.filter((q) => q.room === r).map((q) => q.n));

const apart = (a: Made, b: Made) => Math.abs(a.value - b.value) > a.tol + b.tol + 1e-9;
/** A pip that would be marked correct, or two pips the board could not tell apart from the answer. */
const pipClash = (m: Made) => m.pips.some((p) => !Number.isFinite(p.value) || Math.abs(p.value - m.value) <= m.tol + 1e-9);

/**
 * Every team's questions for a class code: `teams` lists of 12. The same code always gives the same Case Files.
 * Team t's question is made from seed "code|n|t|try", trying again until its answer is far enough from every
 * earlier team's and from Pip's mistakes.
 */
export function buildClass(code: string, teams: number = MAX_TEAMS, tier: Tier = "higher"): Made[][] {
  const out: Made[][] = Array.from({ length: teams }, () => []);
  for (const q of questionsOf(tier)) {
    const spec = q;
    const keys = new Set<string>();
    for (let t = 0; t < teams; t++) {
      for (let tries = 0; ; tries++) {
        if (tries > 2000) throw new Error(`Question ${q.n}: could not make ${teams} different answers.`);
        const seed = `${tier === "higher" ? "" : "F|"}${code}|${q.n}|${t}|${tries}`;
        const made = makeQuestion(spec.family, spec.level, seed);
        if (spec.usable && !spec.usable(made.values)) continue;
        const key = spec.family.key(made.values);
        if (keys.has(key)) continue;
        const m = { ...spec.make(made.values), ref: { family: spec.family.id, level: spec.level, seed } };
        if (pipClash(m) || out.slice(0, t).some((o) => !apart(o[q.n - 1], m))) continue;
        keys.add(key);
        out[t].push(m);
        break;
      }
    }
  }
  return out;
}

export type Verdict = { kind: "ok" } | { kind: "pip"; why: string } | { kind: "other"; team: number } | { kind: "no" } | { kind: "bad" };
const near = (x: number, y: number, tol: number) => Math.abs(x - y) <= tol + 1e-9 * Math.max(1, Math.abs(y));
/** Pip's answers match to within a rounding of the last place a team might write. */
const pipNear = (x: number, y: number) => Math.abs(x - y) <= Math.max(1e-9, Math.abs(y) * 1e-4, Number.isInteger(y) ? 0 : 0.006);

/** The board's verdict on what team t typed for question n. */
export function judge(all: Made[][], playing: number, t: number, n: number, typed: string, tier: Tier = "higher"): Verdict {
  let x = typedValue(typed);
  if (Number.isNaN(x)) return { kind: "bad" };
  if (questionsOf(tier)[n - 1].unsigned) x = Math.abs(x);
  const mine = all[t][n - 1];
  if (near(x, mine.value, mine.tol)) return { kind: "ok" };
  const pip = mine.pips.find((p) => pipNear(x, p.value));
  if (pip) return { kind: "pip", why: pip.why };
  for (let o = 0; o < playing; o++) if (o !== t && near(x, all[o][n - 1].value, all[o][n - 1].tol)) return { kind: "other", team: o };
  return { kind: "no" };
}
