/**
 * Question families for Year 8 NP12 "Compound measures" (engine-first, 14 Dec 2026), writer B's half:
 *
 * - np12.04-average-speed (NP12.04): 1 Two parts, whole hours · 2 Times in minutes · 3 With a stop. Total distance and
 *   total time first, then the ratio table to 1 hour (or 60 minutes). Finding a part's time from its speed first is
 *   np17.15 (Year 10), not here.
 * - np12.05-density-units (NP12.05): 1 g/cm³ to kg/m³ · 2 kg/m³ to g/cm³ · 3 Which is denser. Real densities.
 * - np12.06-pressure-units (NP12.06): 1 N/cm² to N/m² · 2 N/m² to N/cm² · 3 Which is greater. Believable pressures.
 *
 * School method (standard/METHODS.md): a ratio table drawn by the ratio-table tool, two columns headed with the units
 * (upright), the time (or volume, or area) to 1 unit first, the multiplier or divisor beside the arrow. Never a formula
 * triangle. Year 8, non-calculator: whole-number multipliers and divisors, answers whole or short decimals.
 *
 * Density tables are headed "cm³" and "Mass (kg)", not "cm³" and "kg": the ratio-table tool refuses a seven-digit
 * value (1 000 000 cm³ = 1 m³) in a column only 1.5 cm wide, and a longer heading widens both columns instead (the
 * tool's own rule, never shrinking type). Not "Volume (cm³)": the tool prints a power after a space as "Volume( cm³)".
 * The tool holds numbers up to 1 000 000 only, so the grams go into kg first (2.7 g = 0.0027 kg) and the table scales
 * 1 cm³ | 0.0027 kg to 1 000 000 cm³ | 2700 kg. The step prints on the right only ("right: × 1000000", as
 * a7.10-section-rate does), so the widened table fits a booklet column.
 *
 * Template options, as the A4 and NP14 families (./a4-helpers.ts): `help` "full" (the default: the unit fact, the totals
 * or the kg line, and the table with its headings, the numbers given and the 1 (or 60) row; at level 3 of density and
 * pressure the table has headings only, as in "frame", so the pupil starts it from the question), "frame" (the same lines and
 * a table with headings only: every number and step to fill), "none" (working space; the whole table prints on the
 * answers copy only). `form` "card" or "part" (the question's facts without its last sentence, the instruction, so a
 * booklet can put several under one instruction). The values, key and answer of a seed never change with either.
 * No starter form: ratio tables do not fit an A5 starter slot.
 *
 * The decimal point never moves (rule N54): no help here talks about the point; conversions are steps in the table.
 * Every answer is worked out twice: along the table's own steps, and a second way (exact fractions for speed, BigInt
 * digit shifts for the unit changes).
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { compare, div, frac, mul, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, type Help } from "./a4-helpers";
import { answerLine, card, num, text, working } from "./gm8-helpers";
import { decimalText, unitRatio } from "./np17-compound";
import { MATERIALS, MOVERS_KMH, longTripOk } from "./np17-review-measures";

type Item = Card["items"][number];
const NB = "\u00a0";
const F = (n: number, d = 1) => frac(n, d);

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared pieces                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

const UNIT = "kg\\/m³|g\\/cm³|N\\/m²|N\\/cm²|km\\/h|cm³|cm²|m³|m²|km|kg|g|N|hours?|minutes";
const UNIT_RE = new RegExp(`(\\d) (${UNIT})(?![\\w/²³])`, "g");
/** Keeps a number with its unit ("2.7 g/cm³", "45 minutes") and "=" with its sides. */
export const units = (s: string) => s.replace(UNIT_RE, `$1${NB}$2`).replace(/ = /g, `${NB}=${NB}`);
const t = (s: string): Item => text(units(s));

/** An exact short decimal as card text, thousands grouped from five digits ("2 700 000", "2.7", "12 500"). */
export function dec(f: Fraction): string {
  const s = decimalText(f);
  const [w, d] = s.split(".");
  return d ? `${num(Number(w))}.${d}` : num(Number(w));
}
/** A table cell: the exact decimal, ungrouped ("2700000"); the ratio-table tool groups it when it prints. */
const cell = (f: Fraction) => decimalText(f);
/** A hidden cell or step ("[2700]", "right: [× 1000000]"): blank on the pupil copy, answer colour on the answers copy. */
const hide = (x: string): string => {
  const side = x.match(/^(left|right): /);
  if (side) return side[0] + hide(x.slice(side[0].length));
  return x === "" || /^\[.*\]$/.test(x) ? x : `[${x}]`;
};
/** True when the fraction is a decimal with at most `dp` places. */
export const isShort = (f: Fraction, dp: number) => mul(f, F(10 ** dp)).d === 1;

/**
 * The ratio table for a help level: "full" as given ("[x]" cells hidden), "frame" headings only (every cell and step
 * hidden), "none" the whole table on the answers copy only (answerOnly: blank paper of its size on the pupil copy).
 */
function ratio(columns: readonly string[], rows: readonly string[][], steps: readonly string[], help: Help): Item {
  if (help === "frame") return unitRatio(columns, rows.map((r) => r.map(hide)), steps.map(hide));
  return unitRatio(columns, rows, steps, help === "none");
}

/**
 * A printed decimal ("2.7", "0.0025", "12 500") with its digits moved `places` places: left (bigger) for a positive
 * number of places, right (smaller) for a negative one. Worked on the digits with BigInt only, never with a float, as
 * the second way for every unit change.
 */
export function shiftDigits(printed: string, places: number): Fraction {
  const s = printed.replace(/[\s\u00a0\u202f]/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`"${printed}" is not a printed decimal.`);
  const [w, d = ""] = s.split(".");
  const digits = BigInt(w + d);
  const e = places - d.length;
  if (e >= 0) return F(Number(digits * 10n ** BigInt(e)));
  const den = 10n ** BigInt(-e);
  if (digits * 10n ** BigInt(-e) > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Too many digits.");
  return F(Number(digits), Number(den));
}

/** The question's sentences: in part form the last sentence (the instruction) is left for the booklet to give. */
function ask(sentences: readonly string[], template?: Card): Item {
  return t((formOf(template) === "part" ? sentences.slice(0, -1) : sentences).join(" "));
}
/** An answer line across the card (an answer in words: "The washing machine"). */
const wholeLine = (answer: string, prefix: string, suffix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: false }) as Item;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.04-average-speed                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// Movers from np17.02-speed (MOVERS_KMH): [name, verb, km/h range, longest time in hours, after how many hours the
// speed is capped, that cap]. Pronouns for each.
const PRONOUN: Record<string, ["he" | "she" | "it", "his" | "her" | "its"]> = {
  Mia: ["she", "her"], Sam: ["he", "his"], Jess: ["she", "her"], Ali: ["he", "his"],
};
const pronouns = (who: number) => PRONOUN[MOVERS_KMH[who][0]] ?? ["it", "its"];

export type AverageValues = {
  mode: "hours" | "minutes" | "stop";
  who: number;
  /** The two parts' distances, km. */
  d: [number, number];
  /** The two parts' times: whole hours (level 1) or minutes (levels 2, 3). */
  t: [number, number];
  /** Level 3: the stop, minutes (0 otherwise). */
  stop: number;
};
const AVERAGE_MODES = ["hours", "minutes", "stop"] as const;
/** Total time in the table's unit (hours at level 1, minutes after). */
const totalTime = (v: AverageValues) => v.t[0] + v.t[1] + v.stop;
const totalDist = (v: AverageValues) => v.d[0] + v.d[1];
const totalHours = (v: AverageValues) => (v.mode === "hours" ? F(totalTime(v)) : F(totalTime(v), 60));
const partSpeed = (v: AverageValues, i: 0 | 1) => (v.mode === "hours" ? F(v.d[i], v.t[i]) : F(v.d[i] * 60, v.t[i]));

/** The table's rows (time, distance) and steps: total → 1 hour, or total → (common factor) → 60 minutes. */
export function averageTable(v: AverageValues): { rows: [Fraction, Fraction][]; steps: string[] } {
  const T = totalTime(v), D = F(totalDist(v));
  if (v.mode === "hours") return { rows: [[F(T), D], [F(1), div(D, F(T))]], steps: [`÷ ${T}`] };
  const per60 = div(mul(D, F(60)), F(T));
  if (60 % T === 0) return { rows: [[F(T), D], [F(60), per60]], steps: [`× ${60 / T}`] };
  if (T % 60 === 0) return { rows: [[F(T), D], [F(60), per60]], steps: [`÷ ${T / 60}`] };
  const g = gcd(T, 60);
  return { rows: [[F(T), D], [F(g), div(mul(D, F(g)), F(T))], [F(60), per60]], steps: [`÷ ${T / g}`, `× ${60 / g}`] };
}
/** Walks the table: the distance column, step by step, as a pupil does. */
function walk(start: Fraction, steps: readonly string[]): Fraction {
  return steps.reduce((x, s) => {
    const m = s.match(/^([×÷]) (\d+)$/);
    if (!m) throw new Error(`Step "${s}" is not a whole-number step.`);
    return m[1] === "×" ? mul(x, F(Number(m[2]))) : div(x, F(Number(m[2])));
  }, start);
}
const hoursText = (n: number) => `${n} hour${n === 1 ? "" : "s"}`;
const minText = (n: number) => `${n} minutes`;

/** Speeds a mover goes at: whole km/h, in fives from 20 km/h (cars, trains, buses, ferries, fast cyclists). */
function speedsFor(who: number): number[] {
  const [, , lo, hi] = MOVERS_KMH[who];
  const out: number[] = [];
  for (let s = lo; s <= hi; s++) if (s < 20 || s % 5 === 0) out.push(s);
  return out;
}

export const averageSpeed: QuestionFamily<AverageValues> = {
  id: "np12.04-average-speed",
  version: 1,
  objective: "NP12.04",
  title: "Average speed for a whole journey",
  levels: [
    { level: 1, name: "Two parts, whole hours", adds: "Add the two distances and the two times, then the ratio table from the total time to 1 hour." },
    { level: 2, name: "Times in minutes", adds: "The parts are timed in minutes: the total time in minutes, scaled to 60 minutes for km/h." },
    { level: 3, name: "With a stop", adds: "A stop adds time but no distance: it goes in the total time." },
  ],

  draw(r, level) {
    const mode = AVERAGE_MODES[level - 1];
    const who = r.int(0, MOVERS_KMH.length - 1);
    const speeds = speedsFor(who);
    const most = MOVERS_KMH[who][4];
    // Several tries for this mover, so every mover comes up about as often as the others.
    for (let i = 0; i < 60; i++) {
      if (mode === "hours") {
        const t1 = r.int(1, 3), t2 = r.int(1, 3), s1 = r.pick(speeds), s2 = r.pick(speeds);
        const v: AverageValues = { mode, who, d: [s1 * t1, s2 * t2], t: [t1, t2], stop: 0 };
        if (!averageSpeed.problems(v, level).length) return v;
        continue;
      }
      const m1 = 5 * r.int(2, 15), m2 = 5 * r.int(2, 15);
      const stop = mode === "stop" ? 5 * r.int(1, 6) : 0;
      if (m1 + m2 + stop > most * 60) continue;
      // Speeds that go a whole number of km in each part's minutes.
      const fit1 = speeds.filter((s) => (s * m1) % 60 === 0), fit2 = speeds.filter((s) => (s * m2) % 60 === 0);
      if (!fit1.length || !fit2.length) continue;
      const s1 = r.pick(fit1), s2 = r.pick(fit2);
      const v: AverageValues = { mode, who, d: [(s1 * m1) / 60, (s2 * m2) / 60], t: [m1, m2], stop };
      if (!averageSpeed.problems(v, level).length) return v;
    }
    return null;
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , lo, hi, most] = MOVERS_KMH[v.who];
    if (v.mode !== AVERAGE_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (!v.d.every((x) => Number.isInteger(x) && x >= 1)) return [...out, "Each part is a whole number of km."];
    if (v.mode === "hours" && !v.t.every((x) => Number.isInteger(x) && x >= 1 && x <= 3)) out.push("Level 1 parts take 1, 2 or 3 whole hours.");
    if (v.mode !== "hours" && !v.t.every((x) => x % 5 === 0 && x >= 10 && x <= 75 && x !== 60)) out.push("Parts take 10 to 75 minutes, in fives, never 60 minutes (that is 1 hour).");
    if (v.mode === "stop" ? !(v.stop % 5 === 0 && v.stop >= 5 && v.stop <= 30) : v.stop !== 0) out.push("Only level 3 has a stop, of 5 to 30 minutes.");
    if (v.t[0] === v.t[1]) out.push("The parts take different times, so the mean of the two speeds is not the average speed.");
    const s1 = partSpeed(v, 0), s2 = partSpeed(v, 1);
    if (compare(s1, s2) === 0) out.push("The two parts are at different speeds.");
    for (const s of [s1, s2]) if (compare(s, F(lo)) < 0 || compare(s, F(hi)) > 0) out.push("Each part's speed is believable for the mover.");
    const hrs = totalHours(v);
    if (compare(hrs, F(most)) > 0) out.push("The whole journey is believable for the mover.");
    const avg = div(F(totalDist(v)), hrs);
    if (avg.d !== 1) out.push("The average speed is a whole number of km/h.");
    if (!longTripOk(v.who, Math.ceil(avg.n / avg.d), hrs)) out.push("A long trip is at a speed the mover can keep up.");
    for (const i of [0, 1] as const) {
      const ph = v.mode === "hours" ? F(v.t[i]) : F(v.t[i], 60);
      const s = partSpeed(v, i);
      if (!longTripOk(v.who, Math.ceil(s.n / s.d), ph)) out.push("A long part is at a speed the mover can keep up.");
    }
    const T = totalTime(v);
    if (v.mode === "hours" ? T === 1 : T === 60) out.push("The total time is not 1 hour, so the ratio table never divides or multiplies by 1.");
    if (v.mode !== "hours") {
      const g = gcd(T, 60);
      if (T / g > 9 || 60 / g > 6) out.push("The route to 60 minutes is friendly: ÷ at most 9, then × at most 6.");
      const { rows } = averageTable(v);
      if (!rows.every(([, d]) => isShort(d, 1))) out.push("Every distance in the table is whole or one decimal place.");
    }
    return out;
  },

  // Along the table's steps, as a pupil does: the total distance, divided and multiplied to 1 hour (or 60 minutes).
  answer(v) {
    const { steps } = averageTable(v);
    return `${dec(walk(F(totalDist(v)), steps))} km/h`;
  },
  // A second way: total distance ÷ total time in hours, as an exact fraction (minutes ÷ 60).
  check: (v) => `${dec(div(F(v.d[0] + v.d[1]), v.mode === "hours" ? F(v.t[0] + v.t[1]) : F(v.t[0] + v.t[1] + v.stop, 60)))} km/h`,

  key: (v) => `${v.mode}|${v.d.join(",")}|${v.t.join(",")}|${v.stop}`, // the maths only, never who
  features(v): Features {
    return { mode: v.mode, mover: MOVERS_KMH[v.who][0], rows: averageTable(v).rows.length, longer: v.t[0] > v.t[1] ? "first" : "second" };
  },

  card(v, template) {
    const help = helpOf(template);
    const [who, verb] = MOVERS_KMH[v.who];
    const [he, his] = pronouns(v.who);
    const tx = v.mode === "hours" ? hoursText : minText;
    const sentences = [`${who} ${verb} ${v.d[0]} km in ${tx(v.t[0])}.`];
    if (v.mode === "stop") sentences.push(`${cap(he)} stops for ${v.stop} minutes.`);
    sentences.push(`Then ${he} ${verb} ${v.d[1]} km in ${tx(v.t[1])}.`);
    sentences.push(v.mode === "hours"
      ? `Work out ${his} average speed for the whole journey.`
      : `Work out ${his} average speed for the whole journey${v.mode === "stop" ? ", including the stop" : ""}. Give your answer in km/h.`);
    const { rows, steps } = averageTable(v);
    const T = totalTime(v), D = totalDist(v);
    const avg = rows[rows.length - 1][1];
    // The total time and distance are worked out, so hidden; the 1 hour (or 60 minutes) row's time is given.
    const tableRows = rows.map(([time, d], i) => [i === rows.length - 1 ? cell(time) : hide(cell(time)), hide(cell(d))]);
    const tbl = ratio([v.mode === "hours" ? "Hours" : "Minutes", "km"], tableRows, steps.map(hide), help);
    const totals: Item[] = help === "none" ? [] : [
      answerLine(String(D), " km", "Total distance ="),
      answerLine(String(T), v.mode === "hours" ? " hours" : " minutes", "Total time ="),
    ];
    return card([ask(sentences, template), ...totals, working(help === "none" ? 14 : 8), tbl, answerLine(dec(avg), " km/h", "Average speed =")]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.05-density-units                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// Real densities (g/cm³): np17.02-density's materials (MATERIALS) and a few more, so a level has over 20 different
// questions. Every one is at most 2 decimal places, so its kg/m³ is a whole number.
export const DENSITIES: readonly (readonly [string, number])[] = [
  ...MATERIALS,
  ["mercury", 13.6], ["marble", 2.6], ["brick", 1.9], ["diamond", 3.5], ["sea water", 1.03], ["sand", 1.6], ["rubber", 1.2],
  ["balsa wood", 0.16], ["salt", 2.2], ["honey", 1.4], ["butter", 0.91], ["bronze", 8.8], ["candle wax", 0.9], ["quartz", 2.65],
];
const gcm = (m: number) => F(Math.round(DENSITIES[m][1] * 100), 100);
const kgm = (m: number) => mul(gcm(m), F(1000));
const MILLION = "1000000";
const M3 = "1 m³ = 1 000 000 cm³";

export type DensityValues = {
  mode: "to-kg" | "to-g" | "denser";
  /** The material given in g/cm³ (levels 1 and 3) or in kg/m³ (level 2). */
  a: number;
  /** Level 3: the material given in kg/m³ (−1 otherwise). */
  b: number;
  /** Level 3: the material named first. */
  first: "a" | "b";
};
const DENSITY_MODES = ["to-kg", "to-g", "denser"] as const;

/** g/cm³ to kg/m³ along the table: the grams in 1 cm³ into kg (÷ 1000), then × 1 000 000 to 1 000 000 cm³ (1 m³). */
const toKgByTable = (d: Fraction) => mul(div(d, F(1000)), F(1_000_000));
/** kg/m³ to g/cm³ along the table: ÷ 1 000 000 from 1 m³ to 1 cm³, then the kg into grams (× 1000). */
const toGByTable = (d: Fraction) => mul(div(d, F(1_000_000)), F(1000));
const name = (m: number) => DENSITIES[m][0];
/** "Copper", "Sea water": a material named at the start of a sentence or as an answer. */
const Name = (m: number) => cap(name(m));

export const densityUnits: QuestionFamily<DensityValues> = {
  id: "np12.05-density-units",
  version: 1,
  objective: "NP12.05",
  title: "Density in g/cm³ and kg/m³",
  levels: [
    { level: 1, name: "g/cm³ to kg/m³", adds: "The grams in 1 cm³ into kg (÷ 1000), then × 1 000 000 from 1 cm³ to 1 000 000 cm³, which is 1 m³." },
    { level: 2, name: "kg/m³ to g/cm³", adds: "Backwards: ÷ 1 000 000 from 1 m³ (1 000 000 cm³) to 1 cm³, then the kg into grams (× 1000)." },
    { level: 3, name: "Which is denser", adds: "Two materials, one density in each unit: change one so both are in the same unit (the table starts with headings only), then compare." },
  ],

  draw(r, level) {
    const mode = DENSITY_MODES[level - 1];
    const a = r.int(0, DENSITIES.length - 1);
    if (mode !== "denser") return { mode, a, b: -1, first: "a" };
    // Half the time the material given in g/cm³ is the denser one: the bigger number (in kg/m³) is not always the answer.
    const aDenser = r.chance(0.5);
    const others = DENSITIES.map((_, i) => i).filter((i) => {
      const c = compare(gcm(a), gcm(i));
      return aDenser ? c > 0 : c < 0;
    });
    if (!others.length) return null;
    return { mode, a, b: r.pick(others), first: r.chance(0.5) ? "a" : "b" };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== DENSITY_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (!isShort(gcm(v.a), 2) || kgm(v.a).d !== 1) out.push("The density in g/cm³ has at most 2 decimal places, so kg/m³ is whole.");
    if (v.mode === "denser") {
      if (v.b < 0 || v.b === v.a) out.push("Two different materials.");
      else {
        const c = compare(gcm(v.a), gcm(v.b));
        if (c === 0) out.push("The two densities differ.");
        // Close enough that the conversion matters, far enough that a slip is visible: within 4 times of each other.
        const [lo, hi] = c < 0 ? [gcm(v.a), gcm(v.b)] : [gcm(v.b), gcm(v.a)];
        if (compare(hi, mul(lo, F(4))) > 0) out.push("The two densities are within 4 times of each other.");
        if (compare(hi, mul(lo, F(11, 10))) < 0) out.push("The two densities differ by at least a tenth.");
      }
    } else if (v.b !== -1) out.push("Levels 1 and 2 have one material.");
    return out;
  },

  // Along the table (see toKgByTable, toGByTable).
  answer(v) {
    if (v.mode === "to-kg") return `${dec(toKgByTable(gcm(v.a)))} kg/m³`;
    if (v.mode === "to-g") return `${dec(toGByTable(kgm(v.a)))} g/cm³`;
    return compare(toKgByTable(gcm(v.a)), kgm(v.b)) > 0 ? Name(v.a) : Name(v.b);
  },
  // A second way, on the printed digits with BigInt: g/cm³ to kg/m³ moves the digits 3 places left (× 1000), kg/m³ to
  // g/cm³ 3 places right; level 3 changes the kg/m³ one into g/cm³ (the other way from the answer) and compares.
  check(v) {
    if (v.mode === "to-kg") return `${dec(shiftDigits(dec(gcm(v.a)), 3))} kg/m³`;
    if (v.mode === "to-g") return `${dec(shiftDigits(dec(kgm(v.a)), -3))} g/cm³`;
    return compare(shiftDigits(dec(gcm(v.a)), 0), shiftDigits(dec(kgm(v.b)), -3)) > 0 ? Name(v.a) : Name(v.b);
  },

  key: (v) => (v.mode === "denser" ? `${v.mode}|${DENSITIES[v.a][1]}|${DENSITIES[v.b][1]}|${v.first}` : `${v.mode}|${DENSITIES[v.a][1]}`),
  features(v): Features {
    const f: Features = { mode: v.mode, floats: DENSITIES[v.a][1] < 1 ? "floats" : "sinks" };
    if (v.mode === "denser") { f.denser = compare(gcm(v.a), gcm(v.b)) > 0 ? "g/cm³ one" : "kg/m³ one"; f.first = v.first; }
    return f;
  },

  card(v, template) {
    const help = helpOf(template);
    // Mass in kg: the ratio-table tool holds numbers up to 1 000 000, so 2 700 000 g cannot go in the table; 0.0027 kg can.
    const cols = ["cm³", "Mass (kg)"];
    const d = gcm(v.a), D = kgm(v.a), kgPerCm3 = div(d, F(1000));
    const fact: Item[] = help === "full" ? [t(M3)] : [];
    const space = working(help === "none" ? 14 : 8);
    const forward = (m: number, tableHelp: Help): Item[] => [
      ...(help === "none" ? [] : [answerLine(dec(div(gcm(m), F(1000))), " kg", "Mass of 1 cm³ =")]),
      space,
      ratio(cols, [["1", hide(cell(div(gcm(m), F(1000))))], [hide(MILLION), hide(cell(kgm(m)))]], [`right: ${hide(`× ${MILLION}`)}`], tableHelp),
    ];
    if (v.mode === "to-kg")
      return card([
        ask([`The density of ${name(v.a)} is ${dec(d)} g/cm³.`, "Convert this density to kg/m³."], template),
        ...fact, ...forward(v.a, help),
        answerLine(dec(D), " kg/m³", "Density ="),
      ]);
    if (v.mode === "to-g")
      return card([
        ask([`The density of ${name(v.a)} is ${dec(D)} kg/m³.`, "Convert this density to g/cm³."], template),
        ...fact, space,
        ratio(cols, [[MILLION, cell(D)], [hide("1"), hide(cell(kgPerCm3))]], [`right: ${hide(`÷ ${MILLION}`)}`], help),
        // The kg in 1 cm³ into grams (× 1000), as level 1's "Mass of 1 cm³ = ____ kg" line the other way.
        ...(help === "none" ? [] : [answerLine(dec(d), " g", "Mass of 1 cm³ =")]),
        answerLine(dec(d), " g/cm³", "Density ="),
      ]);
    const A = `${Name(v.a)} has a density of ${dec(d)} g/cm³.`;
    const B = `${Name(v.b)} has a density of ${dec(kgm(v.b))} kg/m³.`;
    return card([
      ask([...(v.first === "a" ? [A, B] : [B, A]), "Which material is denser?"], template),
      // Level 3 tables start empty (headings only), even with full help: the pupil chooses which density to change.
      ...fact, ...forward(v.a, help === "full" ? "frame" : help),
      // The conversion takes the row, so the one-word answer after it is a lone short line (as np12.09's "Faster:").
      ...(help === "none" ? [] : [wholeLine(dec(D), `${dec(d)} g/cm³ =`, " kg/m³")]),
      answerLine(densityUnits.answer(v), "", "Denser:"),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.06-pressure-units                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// [what presses on the ground, lowest and highest believable pressure in N/m²]: as np17.02-pressure's objects (a person
// stands at about 700 N on 0.05 m², 14 000 N/m²), with an elephant's foot and a car's tyres for larger pressures.
export const PRESSES = [
  ["a box", 1000, 5000], ["a crate", 500, 6000], ["a wardrobe", 800, 4000], ["a fridge", 1000, 4000], ["a sofa", 300, 2000],
  ["a statue", 2000, 25_000], ["a washing machine", 1500, 3000], ["a person's feet", 10_000, 25_000], ["an elephant's foot", 80_000, 150_000],
  ["a car's tyres", 150_000, 250_000],
] as const;

export type PressureUnitsValues = {
  mode: "to-m" | "to-cm" | "greater";
  /** The thing given in N/cm² (levels 1 and 3) or in N/m² (level 2). */
  a: number;
  /** Its pressure, N/m² (a whole number of hundreds, so N/cm² has at most 2 decimal places). */
  pa: number;
  /** Level 3: the thing given in N/m² and its pressure (−1 and 0 otherwise). */
  b: number;
  pb: number;
  first: "a" | "b";
};
const PRESSURE_MODES = ["to-m", "to-cm", "greater"] as const;
const perCm2 = (pm: number) => F(pm, 10_000);

/** A pressure for a thing: N/m² in hundreds, fives of hundreds above 10 000, thousands above 100 000. */
function pressureFor(r: Random, thing: number): number {
  const [, lo, hi] = PRESSES[thing];
  const unit = hi > 100_000 ? 1000 : hi > 10_000 ? 500 : 100;
  return unit * r.int(Math.ceil(lo / unit), Math.floor(hi / unit));
}
const thingText = (i: number) => PRESSES[i][0];
/** "The wardrobe": a thing as the answer names it. */
const theThing = (i: number) => `The ${thingText(i).replace(/^(a|an) /, "")}`;
/** Where the pressure is: under a foot or tyres, otherwise on the ground under the object. */
const under = (i: number) => (/foot|feet|tyres/.test(thingText(i)) ? `under ${thingText(i)}` : `on the ground under ${thingText(i)}`);

export const pressureUnits: QuestionFamily<PressureUnitsValues> = {
  id: "np12.06-pressure-units",
  version: 1,
  objective: "NP12.06",
  title: "Pressure in N/cm² and N/m²",
  levels: [
    { level: 1, name: "N/cm² to N/m²", adds: "1 m² is 10 000 cm²: from 1 cm², × 10 000 to 1 m²." },
    { level: 2, name: "N/m² to N/cm²", adds: "Backwards: from 10 000 cm² (1 m²), ÷ 10 000 to 1 cm²." },
    { level: 3, name: "Which is greater", adds: "Two pressures, one in each unit: change one so both are in the same unit (the table starts with headings only), then compare." },
  ],

  draw(r, level) {
    const mode = PRESSURE_MODES[level - 1];
    const a = r.int(0, PRESSES.length - 1);
    const pa = pressureFor(r, a);
    if (mode !== "greater") return { mode, a, pa, b: -1, pb: 0, first: "a" };
    // Half the time the pressure given in N/cm² is the greater: the bigger number (in N/m²) is not always the answer.
    const aGreater = r.chance(0.5);
    for (let i = 0; i < 30; i++) {
      const b = r.int(0, PRESSES.length - 1);
      if (b === a) continue;
      const pb = pressureFor(r, b);
      if ((pa > pb) !== aGreater) continue;
      const v: PressureUnitsValues = { mode, a, pa, b, pb, first: r.chance(0.5) ? "a" : "b" };
      if (!pressureUnits.problems(v, level).length) return v;
    }
    return null;
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== PRESSURE_MODES[level - 1]) out.push("The question type belongs to another level.");
    const [, lo, hi] = PRESSES[v.a];
    if (v.pa < lo || v.pa > hi) out.push("The pressure is believable for the object.");
    if (v.pa % 100 !== 0) out.push("The pressure in N/cm² has at most 2 decimal places.");
    if (v.pa === 10_000) out.push("The pressure is not 1 N/cm², so the answer is not the 10 000 of the table.");
    if (v.mode === "greater") {
      if (v.b < 0 || v.b === v.a) out.push("Two different objects.");
      else {
        const [, blo, bhi] = PRESSES[v.b];
        if (v.pb < blo || v.pb > bhi || v.pb % 100 !== 0) out.push("The second pressure is believable for its object.");
        const [small, big] = [Math.min(v.pa, v.pb), Math.max(v.pa, v.pb)];
        if (big * 10 < small * 11) out.push("The two pressures differ by at least a tenth.");
        if (big > small * 5) out.push("The two pressures are within 5 times of each other.");
      }
    } else if (v.b !== -1) out.push("Levels 1 and 2 have one object.");
    return out;
  },

  // Along the table: from 1 cm², × 10 000 to 1 m² (or from 10 000 cm², ÷ 10 000 to 1 cm²).
  answer(v) {
    if (v.mode === "to-m") return `${dec(mul(perCm2(v.pa), F(10_000)))} N/m²`;
    if (v.mode === "to-cm") return `${dec(div(F(v.pa), F(10_000)))} N/cm²`;
    return compare(mul(perCm2(v.pa), F(10_000)), F(v.pb)) > 0 ? theThing(v.a) : theThing(v.b);
  },
  // A second way, on the printed digits with BigInt: the digits move 4 places (left into N/m², right into N/cm²);
  // level 3 changes the N/m² one into N/cm² (the other way from the answer) and compares.
  check(v) {
    if (v.mode === "to-m") return `${dec(shiftDigits(dec(perCm2(v.pa)), 4))} N/m²`;
    if (v.mode === "to-cm") return `${dec(shiftDigits(num(v.pa), -4))} N/cm²`;
    return compare(shiftDigits(dec(perCm2(v.pa)), 0), shiftDigits(num(v.pb), -4)) > 0 ? theThing(v.a) : theThing(v.b);
  },

  key: (v) => (v.mode === "greater" ? `${v.mode}|${v.pa}|${v.pb}|${v.first}` : `${v.mode}|${v.pa}`),
  features(v): Features {
    const f: Features = { mode: v.mode, thing: PRESSES[v.a][0], size: v.pa < 10_000 ? "under 1 N/cm²" : "1 N/cm² or more" };
    if (v.mode === "greater") { f.greater = v.pa > v.pb ? "N/cm² one" : "N/m² one"; f.first = v.first; }
    return f;
  },

  card(v, template) {
    const help = helpOf(template);
    const cols = ["cm²", "N"];
    const p = perCm2(v.pa);
    const fact: Item[] = help === "full" ? [t("1 m² = 10 000 cm²")] : [];
    const space = working(help === "none" ? 14 : 8);
    if (v.mode === "to-m")
      return card([
        ask([`The pressure ${under(v.a)} is ${dec(p)} N/cm².`, "Convert this pressure to N/m²."], template),
        ...fact, space,
        ratio(cols, [["1", cell(p)], [hide("10000"), hide(String(v.pa))]], [hide("× 10000")], help),
        answerLine(num(v.pa), " N/m²", "Pressure ="),
      ]);
    if (v.mode === "to-cm")
      return card([
        ask([`The pressure ${under(v.a)} is ${num(v.pa)} N/m².`, "Convert this pressure to N/cm²."], template),
        ...fact, space,
        ratio(cols, [["10000", String(v.pa)], [hide("1"), hide(cell(p))]], [hide("÷ 10000")], help),
        answerLine(dec(p), " N/cm²", "Pressure ="),
      ]);
    const A = `The pressure ${under(v.a)} is ${dec(p)} N/cm².`;
    const B = `The pressure ${under(v.b)} is ${num(v.pb)} N/m².`;
    return card([
      ask([...(v.first === "a" ? [A, B] : [B, A]), "Which pressure is greater?"], template),
      // Level 3 tables start empty (headings only), even with full help: the value to change is in the question only.
      ...fact, space,
      ratio(cols, [["1", cell(p)], [hide("10000"), hide(String(v.pa))]], [hide("× 10000")], help === "full" ? "frame" : help),
      ...(help === "none" ? [] : [answerLine(num(v.pa), " N/m²", `${dec(p)} N/cm² =`)]),
      wholeLine(pressureUnits.answer(v), "Greater:"),
    ]);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const NP12_UNITS = [averageSpeed, densityUnits, pressureUnits] as unknown as QuestionFamily<never>[];
