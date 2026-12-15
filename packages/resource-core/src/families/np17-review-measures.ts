/**
 * Question families for NP17.01 to NP17.03 (Year 10, review of NP12 compound measures), as the NP17.01 and NP17.03
 * booklets ask them. Method (Hanley scheme): a ratio table headed with the units, the time (or volume, or area) first and
 * scaled to 1, the multiplier or divisor beside the arrow. Every number is believable for what it describes: speeds for
 * the mover, densities of real materials, forces and areas of real objects (review of 10 Dec 2026, which found a 30 N
 * block and a runner at 20 km/h for 30 km). Each family's `problems` holds those ranges and the tests sample them.
 *
 * - np17.01-convert-units: m/s to m/min, m/s to km/h, km/h to m/s, km/h to m/min.
 * - np17.02-speed, np17.02-density, np17.02-pressure: find the rate, then the amount, then the time (volume, area).
 * - np17.03-journey-time: the time a journey takes as a clock time (arrival, minutes, latest set-off).
 * - np17.03-shape-measures: a cuboid's volume or a rectangle's area first, then density, mass, pressure or a length.
 */
import type { QuestionFamily } from "../engine/family";
import { add, compare, div, frac, mul, type Fraction } from "../engine/fraction";
import { answerLine, card, num, working } from "./gm8-helpers";
import { starterOf } from "./a4-helpers";
import { cell, clock, dec, h, isShort, step, t, table, withHelp } from "./np17-review-helpers";

const F = (n: number, d = 1) => frac(n, d);
/** A number as the card prints it ("1 192.8", "2.7") read back exactly, digit by digit. */
export function printed(s: string): Fraction {
  const [w, d = ""] = s.replace(/[^\d.]/g, "").split(".");
  return F(Number(w + d), 10 ** d.length);
}
/** a ÷ b found by counting up in hundredths until k/100 × b reaches a (refuses an answer past 2 decimal places). */
function byHundredths(a: Fraction, b: Fraction): Fraction {
  for (let k = 1; k <= 100_000; k++) { const c = compare(mul(F(k, 100), b), a); if (c === 0) return F(k, 100); if (c > 0) break; }
  return F(-1);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.01-convert-units                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// [mover, verb, slowest and fastest believable speed in m/s]
export const MOVERS_MS = [
  ["A runner", "runs", 3, 5], ["A cyclist", "rides", 4, 10], ["A car", "travels", 10, 31], ["A train", "travels", 20, 55],
  ["A swimmer", "swims", 1, 1.5], ["A horse", "gallops", 10, 18], ["A boat", "sails", 3, 15], ["A lift", "moves", 1, 5],
] as const;
// Real densities (g/cm³), as GCSE questions print them.
export const MATERIALS = [
  ["aluminium", 2.7], ["iron", 7.9], ["copper", 8.9], ["gold", 19.3], ["silver", 10.5], ["lead", 11.3], ["steel", 7.8],
  ["zinc", 7.1], ["tin", 7.3], ["titanium", 4.5], ["brass", 8.5], ["glass", 2.5], ["concrete", 2.4], ["ice", 0.92],
  ["oak", 0.75], ["pine", 0.5], ["cork", 0.24], ["platinum", 21.4], ["nickel", 8.9], ["granite", 2.7],
] as const;
const dens = (m: number) => F(Math.round(MATERIALS[m][1] * 100), 100);

export type ConvertValues = { mode: "min" | "kmh" | "ms" | "kmin"; who: number; /** m/s × 10, or (level 4) km/h */ v: number };
const CONVERT_MODES = ["min", "kmh", "ms", "kmin"] as const;
const msOf = (v: ConvertValues) => F(v.v, 10);

export const convertUnits: QuestionFamily<ConvertValues> = withHelp({
  id: "np17.01-convert-units",
  version: 1,
  objective: "NP17.01",
  title: "Convert compound units",
  levels: [
    { level: 1, name: "m/s to m/min", adds: "One step in the ratio table: 1 second to 60 seconds." },
    { level: 2, name: "m/s to km/h", adds: "Two steps, × 60 then × 60 to 3600 seconds, then metres into km." },
    { level: 3, name: "km/h to m/s", adds: "Backwards: km into metres first, then ÷ 60 and ÷ 60 down to 1 second." },
    { level: 4, name: "km/h to m/min", adds: "Backwards: km into metres in 3600 seconds, then ÷ 60 to 60 seconds, which is 1 minute." },
  ],

  draw(r, level) {
    const mode = CONVERT_MODES[level - 1];
    const who = r.int(0, MOVERS_MS.length - 1);
    const [, , lo, hi] = MOVERS_MS[who];
    // Level 4: a whole km/h in 3s inside the mover's range, so the m/min answer has at most 1 decimal place.
    if (mode === "kmin") {
      const ks: number[] = [];
      for (let k = Math.ceil(lo * 3.6); k <= Math.floor(hi * 3.6); k++) if (k % 3 === 0) ks.push(k);
      return ks.length ? { mode, who, v: r.pick(ks) } : null;
    }
    // Levels 1 and 2: speeds in halves (km/h at most 1 dp). Level 3: whole m/s or steps of 2.5 m/s, so the km/h given
    // has at most 1 decimal place (25.2 km/h is 7 m/s; 45 km/h is 12.5 m/s).
    const choices: number[] = [];
    for (let x = lo * 10; x <= hi * 10; x += 5) if (mode !== "ms" || x % 10 === 0 || x % 25 === 0) choices.push(x);
    if (!choices.length) return null;
    return { mode, who, v: r.pick(choices) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== CONVERT_MODES[level - 1]) out.push("The question type belongs to another level.");
    const [, , lo, hi] = MOVERS_MS[v.who];
    if (v.mode === "kmin") {
      if (v.v < lo * 3.6 || v.v > hi * 3.6) out.push("The speed is believable for the mover.");
      if (!isShort(F(v.v * 1000, 60), 1)) out.push("The m/min answer has at most 1 decimal place.");
      return out;
    }
    if (v.v < lo * 10 || v.v > hi * 10) out.push("The speed is believable for the mover.");
    if (v.v === 10) out.push("The speed is not 1 m/s, so the table never multiplies 1 by 1.");
    const kmh = mul(msOf(v), F(18, 5));
    if (v.mode === "kmh" && !isShort(kmh, 1)) out.push("The km/h answer has at most 1 decimal place.");
    if (v.mode === "ms" && !isShort(kmh, 1)) out.push("The speed given in km/h has at most 1 decimal place.");
    return out;
  },

  answer(v) {
    if (v.mode === "kmin") return `${dec(div(F(v.v * 1000), F(60)))} m/min`;
    const ms = msOf(v);
    if (v.mode === "min") return `${dec(mul(ms, F(60)))} m/min`;
    if (v.mode === "kmh") return `${dec(div(mul(ms, F(3600)), F(1000)))} km/h`;
    return `${dec(div(mul(mul(ms, F(18, 5)), F(1000)), F(3600)))} m/s`;
  },

  // A second way: the 3.6 rule (1 m/s = 3.6 km/h); m/min by adding 60 seconds' worth; km/h to m/min as km/h ÷ 3.6 × 60.
  check(v) {
    if (v.mode === "kmin") return `${dec(mul(mul(F(v.v), F(10, 36)), F(60)))} m/min`;
    const ms = msOf(v);
    if (v.mode === "min") {
      let total = F(0);
      for (let s = 0; s < 60; s++) total = F(total.n * ms.d + ms.n * total.d, total.d * ms.d);
      return `${dec(total)} m/min`;
    }
    if (v.mode === "kmh") return `${dec(mul(ms, F(36, 10)))} km/h`;
    // From the printed km/h (read back digit by digit): × 5/18, the rule 1 km/h = 5/18 m/s.
    return `${dec(mul(printed(dec(mul(ms, F(18, 5)))), F(5, 18)))} m/s`;
  },

  key: (v) => `${v.mode}|${v.v}`,
  features: (v) => ({ mode: v.mode, mover: MOVERS_MS[v.who][0], whole: v.mode === "kmin" || v.v % 10 === 0 ? "whole" : "decimal" }),

  card(v) {
    if (v.mode === "kmin") {
      const [who, verb] = MOVERS_MS[v.who];
      const m = F(v.v * 1000), perMin = div(m, F(60));
      return card([
        t(`${who} ${verb} at ${v.v} km/h. Convert this speed into m/min.`),
        working(8),
        // The same route as levels 1 to 3: seconds first, 3600 seconds in an hour, then ÷ 60 to 60 seconds (1 minute).
        table(["Seconds", "Metres"], [["3600", h(cell(m))], [h("60"), h(cell(perMin))]], [h("÷ 60")]),
        answerLine(dec(perMin), " m/min", "Speed ="),
      ]);
    }
    const [who, verb] = MOVERS_MS[v.who];
    const ms = msOf(v);
    const m60 = mul(ms, F(60)), m3600 = mul(ms, F(3600));
    if (v.mode === "min")
      return card([
        t(`${who} ${verb} at ${dec(ms)} m/s. Convert this speed into m/min.`),
        working(8),
        table(["Seconds", "Metres"], [["1", cell(ms)], [h("60"), h(cell(m60))]], [h("× 60")]),
        answerLine(dec(m60), " m/min", "Speed ="),
      ]);
    if (v.mode === "kmh")
      return card([
        t(`${who} ${verb} at ${dec(ms)} m/s. Convert this speed into km/h.`),
        working(8),
        table(["Seconds", "Metres"], [["1", cell(ms)], [h("60"), h(cell(m60))], [h("3600"), h(cell(m3600))]], [h("× 60"), h("× 60")]),
        answerLine(dec(div(m3600, F(1000))), " km/h", "Speed ="),
      ]);
    const kmh = mul(ms, F(18, 5));
    return card([
      t(`${who} ${verb} at ${dec(kmh)} km/h. Convert this speed into m/s.`),
      working(8),
      table(["Seconds", "Metres"], [["3600", h(cell(m3600))], [h("60"), h(cell(m60))], [h("1"), h(cell(ms))]], [h("÷ 60"), h("÷ 60")]),
      answerLine(dec(ms), " m/s", "Speed ="),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.02-speed                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

// [mover, verb, km/h range, longest believable time in hours, after how many hours the speed is capped, that cap]:
// nobody drives at 110 km/h for 5 hours or runs at 15 km/h for 2 hours (review, 10 Dec 2026).
export const MOVERS_KMH = [
  ["Mia", "walks", 3, 6, 4, 4, 6], ["Sam", "runs", 8, 15, 2, 1, 12], ["Jess", "cycles", 12, 30, 4, 2, 22], ["Ali", "drives", 30, 110, 5, 2, 90],
  ["A train", "travels", 60, 200, 4, 4, 200], ["A bus", "travels", 20, 60, 3, 3, 60], ["A lorry", "travels", 40, 90, 5, 5, 90], ["A ferry", "sails", 20, 50, 4, 4, 50],
] as const;
/** The rule a long trip keeps: for `after` hours or more, at most `cap` km/h (a 2-hour drive averages at most 90). */
export function longTripOk(who: number, s: number, hours: Fraction): boolean {
  const [, , , , , after, cap] = MOVERS_KMH[who];
  return hours.n < after * hours.d || s <= cap;
}
export type SpeedValues = { mode: "speed" | "distance" | "time"; who: number; s: number; /** quarter hours */ q: number };
const SPEED_MODES = ["speed", "distance", "time"] as const;
const hoursOf = (v: { q: number }) => F(v.q, 4);
const distOf = (v: SpeedValues) => mul(F(v.s), hoursOf(v));
const hoursText = (f: Fraction) => `${dec(f)} hour${f.n === f.d ? "" : "s"}`;

export const speedDistanceTime: QuestionFamily<SpeedValues> = withHelp({
  id: "np17.02-speed",
  version: 1,
  objective: "NP17.02",
  title: "Speed, distance and time",
  // Silent starters (Year 9 run 4, 14 Dec 2026): the question and an answer line, no ratio table (its blank paper is
  // taller than a starter slot); pupils draw their own table in the working space.
  starterForm: true,
  levels: [
    { level: 1, name: "Find the speed", adds: "Distance and time given: scale the time to 1 hour." },
    { level: 2, name: "Find the distance", adds: "Speed and time given: from 1 hour, scale to the time." },
    { level: 3, name: "Find the time", adds: "Speed and distance given: from 1 hour, find the time that gives the distance." },
  ],

  draw(r, level) {
    const who = r.int(0, MOVERS_KMH.length - 1);
    const [, , lo, hi, most] = MOVERS_KMH[who];
    const s = r.int(lo, hi);
    const q = level === 1 ? 2 * r.int(1, most * 2) : r.int(2, most * 4);
    return { mode: SPEED_MODES[level - 1], who, s, q };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , lo, hi, most] = MOVERS_KMH[v.who];
    if (v.mode !== SPEED_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.s < lo || v.s > hi) out.push("The speed is believable for the mover.");
    if (v.q < 2 || v.q > most * 4) out.push("The time is at least half an hour and believable for the mover.");
    if (!longTripOk(v.who, v.s, hoursOf(v))) out.push("A long trip is at a speed the mover can keep up.");
    if (v.q === 4) out.push("The time is not 1 hour, so the ratio table never divides or multiplies by 1.");
    const d = distOf(v);
    if (!isShort(d, 1)) out.push("The distance has at most 1 decimal place.");
    if (v.mode !== "distance" && d.d !== 1) out.push("A distance given is a whole number of km.");
    if (v.mode === "speed" && v.q % 2) out.push("Level 1 times are whole or half hours.");
    if (v.s % 10 === 0 && v.mode === "speed" && v.q === 2) out.push("Not every question doubles a round speed.");
    return out;
  },

  answer(v) {
    if (v.mode === "speed") return `${v.s} km/h`;
    if (v.mode === "distance") return `${dec(distOf(v))} km`;
    return hoursText(hoursOf(v));
  },

  // A second way, in minutes: speed = 60 × distance ÷ minutes; distance = speed × minutes ÷ 60; time = 60 × distance ÷ speed.
  check(v) {
    const minutes = 15 * v.q;
    const d = mul(F(v.s * minutes), F(1, 60));
    if (v.mode === "speed") return `${dec(div(mul(d, F(60)), F(minutes)))} km/h`;
    if (v.mode === "distance") return `${dec(d)} km`;
    return hoursText(div(div(mul(d, F(60)), F(v.s)), F(60)));
  },

  key: (v) => `${v.mode}|${v.s}|${v.q}`,
  features: (v) => ({ mode: v.mode, mover: MOVERS_KMH[v.who][0], time: v.q % 4 === 0 ? "whole" : v.q % 2 === 0 ? "half" : "quarter" }),

  card(v, template) {
    const [who, verb] = MOVERS_KMH[v.who];
    const hrs = hoursOf(v), d = distOf(v);
    const pro = who.startsWith("A ") ? "its" : ["Mia", "Jess"].includes(who) ? "her" : "his";
    const thing = who.startsWith("A ") ? `the ${who.slice(2)}` : who;
    if (starterOf(template)) {
      if (v.mode === "speed") return card([t(`${who} ${verb} ${dec(d)} km in ${hoursText(hrs)}. Work out ${pro} average speed.`), working(10), answerLine(String(v.s), " km/h", "Speed =")]);
      if (v.mode === "distance") return card([t(`${who} ${verb} at ${v.s} km/h for ${hoursText(hrs)}. How far does ${thing} go?`), working(10), answerLine(dec(d), " km", "Distance =")]);
      return card([t(`${who} ${verb} ${dec(d)} km at ${v.s} km/h. How many hours does this take?`), working(10), answerLine(dec(hrs), " hours", "Time =")]);
    }
    if (v.mode === "speed")
      return card([
        t(`${who} ${verb} ${dec(d)} km in ${hoursText(hrs)}. Work out ${pro} average speed.`),
        working(8),
        table(["Hours", "km"], [[cell(hrs), cell(d)], ["1", h(String(v.s))]], [h(step(hrs, F(1)))]),
        answerLine(String(v.s), " km/h", "Average speed ="),
      ]);
    if (v.mode === "distance")
      return card([
        t(`${who} ${verb} at an average speed of ${v.s} km/h for ${hoursText(hrs)}. Work out the distance ${thing} ${verb}.`),
        working(8),
        table(["Hours", "km"], [["1", String(v.s)], [cell(hrs), h(cell(d))]], [h(step(F(1), hrs))]),
        answerLine(dec(d), " km", "Distance ="),
      ]);
    return card([
      t(`${who} ${verb} ${dec(d)} km at an average speed of ${v.s} km/h. Work out the time this takes. Give your answer in hours.`),
      working(8),
      table(["Hours", "km"], [["1", String(v.s)], [h(cell(hrs)), cell(d)]], [h(step(F(1), hrs))]),
      answerLine(dec(hrs), " hours", "Time ="),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.02-density                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

// Pieces of material a booklet prints: cm³ from 2 to 500, never more than 6 kg.
export type DensityValues = { mode: "density" | "mass" | "volume"; mat: number; vol: number };
const DENSITY_MODES = ["density", "mass", "volume"] as const;
const massOf = (v: { mat: number; vol: number }) => mul(dens(v.mat), F(v.vol));

export const density: QuestionFamily<DensityValues> = withHelp({
  id: "np17.02-density",
  version: 1,
  objective: "NP17.02",
  title: "Density, mass and volume",
  levels: [
    { level: 1, name: "Find the density", adds: "Mass and volume given: scale the volume to 1 cm³." },
    { level: 2, name: "Find the mass", adds: "Density and volume given: from 1 cm³, scale to the volume." },
    { level: 3, name: "Find the volume", adds: "Density and mass given: from 1 cm³, find the volume that gives the mass." },
  ],

  draw(r, level) {
    const mat = r.int(0, MATERIALS.length - 1);
    const vol = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 25, 30, 40, 50, 60, 75, 80, 100, 120, 150, 200, 250, 300, 400, 500]);
    return { mode: DENSITY_MODES[level - 1], mat, vol };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== DENSITY_MODES[level - 1]) out.push("The question type belongs to another level.");
    const m = massOf(v);
    if (!isShort(m, 1)) out.push("The mass has at most 1 decimal place.");
    if (m.n > 6000 * m.d) out.push("A piece of material a pupil could hold: at most 6 kg.");
    if (m.n < m.d) out.push("The mass is at least 1 g.");
    return out;
  },

  answer(v) {
    if (v.mode === "density") return `${dec(dens(v.mat))} g/cm³`;
    if (v.mode === "mass") return `${dec(massOf(v))} g`;
    return `${v.vol} cm³`;
  },

  // A second way, from the printed numbers only: the density is the material's (× volume gives the mass back), the
  // mass by hundredths of a gram, the volume by counting up in 1 cm³ pieces until the mass is reached.
  check(v) {
    // Only what the card prints: the mass and density read back from their printed text.
    const m = printed(dec(massOf(v))), d = printed(dec(dens(v.mat)));
    if (v.mode === "density") return `${dec(byHundredths(m, F(v.vol)))} g/cm³`;
    if (v.mode === "mass") { let acc = F(0); for (let i = 0; i < v.vol; i++) acc = add(acc, d); return `${dec(acc)} g`; }
    let k = 0, acc = F(0);
    while (compare(acc, m) < 0 && k < 10_000) { k++; acc = add(acc, d); }
    return `${k} cm³`;
  },

  key: (v) => `${v.mode}|${MATERIALS[v.mat][1]}|${v.vol}`,
  features: (v) => ({ mode: v.mode, material: MATERIALS[v.mat][0], light: MATERIALS[v.mat][1] < 1 ? "floats" : "sinks" }),

  card(v) {
    const [name] = MATERIALS[v.mat];
    const d = dens(v.mat), m = massOf(v);
    const piece = `A piece of ${name}`;
    if (v.mode === "density")
      return card([
        t(`${piece} has a volume of ${v.vol} cm³ and a mass of ${dec(m)} g. Work out the density of the ${name}.`),
        working(8),
        table(["cm³", "g"], [[String(v.vol), cell(m)], ["1", h(cell(d))]], [h(step(F(v.vol), F(1)))]),
        answerLine(dec(d), " g/cm³", "Density ="),
      ]);
    if (v.mode === "mass")
      return card([
        t(`The density of ${name} is ${dec(d)} g/cm³. ${piece} has a volume of ${v.vol} cm³. Work out its mass.`),
        working(8),
        table(["cm³", "g"], [["1", cell(d)], [String(v.vol), h(cell(m))]], [h(step(F(1), F(v.vol)))]),
        answerLine(dec(m), " g", "Mass ="),
      ]);
    return card([
      t(`The density of ${name} is ${dec(d)} g/cm³. ${piece} has a mass of ${dec(m)} g. Work out its volume.`),
      working(8),
      table(["cm³", "g"], [["1", cell(d)], [h(String(v.vol)), cell(m)]], [h(step(F(1), F(v.vol)))]),
      answerLine(String(v.vol), " cm³", "Volume ="),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.02-pressure                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

// [thing, weight range (N), base area range (m², as hundredths), pressure range (N/m²)]: a person stands at about
// 700 N on about 0.05 m²; a box's weight goes with the size of its base (no 800 N box on 0.04 m²).
export const PRESSERS = [
  ["A box", 50, 800, 4, 100, 1000, 5000], ["A crate", 200, 3000, 25, 250, 500, 6000], ["A wardrobe", 400, 1500, 30, 70, 800, 4000],
  ["A fridge", 500, 1200, 25, 60, 1000, 4000], ["A sofa", 300, 1000, 50, 120, 300, 2000], ["A statue", 1000, 5000, 20, 200, 2000, 25000],
  ["A washing machine", 600, 900, 30, 40, 1500, 3000], ["A person", 400, 1000, 4, 8, 5000, 25000],
] as const;
export type PressureValues = { mode: "pressure" | "force" | "area"; thing: number; force: number; /** m² × 100 */ a: number };
const PRESSURE_MODES = ["pressure", "force", "area"] as const;
const areaOf = (v: { a: number }) => F(v.a, 100);
const pOf = (v: PressureValues) => div(F(v.force), areaOf(v));

export const pressure: QuestionFamily<PressureValues> = withHelp({
  id: "np17.02-pressure",
  version: 1,
  objective: "NP17.02",
  title: "Pressure, force and area",
  levels: [
    { level: 1, name: "Find the pressure", adds: "Force and area given: scale the area to 1 m²." },
    { level: 2, name: "Find the force", adds: "Pressure and area given: from 1 m², scale to the area." },
    { level: 3, name: "Find the area", adds: "Pressure and force given: from 1 m², find the area that gives the force." },
  ],

  draw(r, level) {
    const thing = r.int(0, PRESSERS.length - 1);
    const [, flo, fhi, alo, ahi] = PRESSERS[thing];
    const force = 10 * r.int(Math.ceil(flo / 10), Math.floor(fhi / 10));
    const as = [] as number[];
    for (let a = alo; a <= ahi; a++) if (a % 5 === 0 || a < 10) as.push(a);
    return { mode: PRESSURE_MODES[level - 1], thing, force, a: r.pick(as) };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, flo, fhi, alo, ahi] = PRESSERS[v.thing];
    if (v.mode !== PRESSURE_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.force < flo || v.force > fhi) out.push("The weight is believable for the object.");
    if (v.a < alo || v.a > ahi) out.push("The area is believable for the object.");
    if (v.a === 100) out.push("The area is not 1 m², so the ratio table never divides or multiplies by 1.");
    const p = pOf(v);
    const [, , , , , plo, phi] = PRESSERS[v.thing];
    if (compare(p, F(plo)) < 0 || compare(p, F(phi)) > 0) out.push("The weight goes with the size of the base: the pressure is believable for the object.");
    if (p.d !== 1) out.push("The pressure is a whole number of N/m².");
    if (v.mode === "area" && !isShort(areaOf(v), 2)) out.push("The area has at most 2 decimal places.");
    return out;
  },

  answer(v) {
    if (v.mode === "pressure") return `${num(pOf(v).n)} N/m²`;
    if (v.mode === "force") return `${num(v.force)} N`;
    return `${dec(areaOf(v))} m²`;
  },

  // A second way, in cm² (whole numbers): N per cm², then × 10 000 for N per m²; force and area back from those.
  check(v) {
    const cm2 = v.a * 100;
    const perM2 = mul(F(v.force, cm2), F(10_000));
    if (v.mode === "pressure") return perM2.d === 1 ? `${num(perM2.n)} N/m²` : "not whole";
    if (v.mode === "force") return `${num(mul(perM2, F(cm2, 10_000)).n)} N`;
    return `${dec(div(F(v.force), perM2))} m²`;
  },

  key: (v) => `${v.mode}|${v.force}|${v.a}`,
  features: (v) => ({ mode: v.mode, thing: PRESSERS[v.thing][0], small: v.a < 100 ? "under 1 m²" : "over 1 m²" }),

  card(v) {
    const [thing] = PRESSERS[v.thing];
    const A = areaOf(v), p = pOf(v);
    const what = thing === "A person" ? "the area of their shoes on the ground" : "the area of its base";
    if (v.mode === "pressure")
      return card([
        t(`${thing} has a weight of ${num(v.force)} N. ${what[0].toUpperCase()}${what.slice(1)} is ${dec(A)} m². Work out the pressure on the ground. Give your answer in N/m².`),
        working(8),
        table(["m²", "N"], [[cell(A), String(v.force)], ["1", h(String(p.n))]], [h(step(A, F(1)))]),
        answerLine(num(p.n), " N/m²", "Pressure ="),
      ]);
    if (v.mode === "force")
      return card([
        t(`${thing} stands on the ground. ${what[0].toUpperCase()}${what.slice(1)} is ${dec(A)} m². The pressure on the ground is ${num(p.n)} N/m². Work out the force on the ground.`),
        working(8),
        table(["m²", "N"], [["1", String(p.n)], [cell(A), h(String(v.force))]], [h(step(F(1), A))]),
        answerLine(num(v.force), " N", "Force ="),
      ]);
    return card([
      t(`${thing} has a weight of ${num(v.force)} N. The pressure on the ground is ${num(p.n)} N/m². Work out ${what}.`),
      working(8),
      table(["m²", "N"], [["1", String(p.n)], [h(cell(A)), String(v.force)]], [h(step(F(1), A))]),
      answerLine(dec(A), " m²", "Area ="),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.03-journey-time                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

const JOURNEYS = [
  ["A train", "travels", 60, 160, 4], ["A coach", "travels", 40, 90, 5], ["Ali", "drives", 40, 100, 5], ["A lorry", "travels", 40, 80, 5],
  ["Jess", "cycles", 12, 25, 4], ["A ferry", "sails", 20, 45, 4], ["Kai", "drives", 40, 100, 5], ["A bus", "travels", 20, 50, 3],
] as const;
export type JourneyValues = { mode: "arrive" | "minutes" | "leave"; who: number; s: number; d: number; /** minutes after midnight: leaving (arrive, minutes) or arriving by (leave) */ at: number };
const JOURNEY_MODES = ["arrive", "minutes", "leave"] as const;
const tripHours = (v: JourneyValues) => F(v.d, v.s);

export const journeyTime: QuestionFamily<JourneyValues> = withHelp({
  id: "np17.03-journey-time",
  version: 1,
  objective: "NP17.03",
  title: "Journey times as clock times",
  levels: [
    { level: 1, name: "Arrival time", adds: "The time in hours is a half or a quarter: change it to hours and minutes, then add it on." },
    { level: 2, name: "Decimal hours", adds: "The decimal part is not a half or a quarter (0.65 hours is 39 minutes): × 60 for the minutes." },
    { level: 3, name: "Latest set-off time", adds: "Backwards: take the journey time away from the time it must arrive by." },
  ],

  draw(r, level) {
    const mode = JOURNEY_MODES[level - 1];
    const who = r.int(0, JOURNEYS.length - 1);
    const [, , lo, hi, most] = JOURNEYS[who];
    const s = r.int(lo, hi);
    const minutes = mode === "arrive" ? 15 * r.int(2, most * 4) : 3 * r.int(10, most * 20);
    const d = mul(F(s), F(minutes, 60));
    if (d.d !== 1) return null;
    const at = mode === "leave" ? 5 * r.int(10 * 12, 21 * 12) : 5 * r.int(6 * 12, 18 * 12);
    return { mode, who, s, d: d.n, at };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , lo, hi, most] = JOURNEYS[v.who];
    if (v.mode !== JOURNEY_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.s < lo || v.s > hi) out.push("The speed is believable for the mover.");
    const hrs = tripHours(v);
    if (["drives", "cycles"].includes(JOURNEYS[v.who][1]) && hrs.n >= 2 * hrs.d && v.s > (JOURNEYS[v.who][1] === "drives" ? 90 : 22)) out.push("A long trip is at a speed the mover can keep up.");
    const mins = mul(hrs, F(60));
    if (mins.d !== 1) out.push("The journey takes a whole number of minutes.");
    if (!isShort(hrs, 2)) out.push("The time in hours is a short decimal.");
    if (mins.n < 30 || mins.n > most * 60) out.push("The journey takes half an hour or more and is believable for the mover.");
    if (mins.n === 60) out.push("The journey is not exactly 1 hour, so the ratio table never multiplies by 1.");
    const quarter = mins.n % 15 === 0;
    if (v.mode === "arrive" && (!quarter || mins.n % 60 === 0)) out.push("Level 1 times end in a half or a quarter of an hour.");
    if (v.mode !== "arrive" && quarter) out.push("Levels 2 and 3 have minutes that are not a quarter of an hour.");
    if (v.mode === "minutes" && mins.n % 60 === 0) out.push("The time is not a whole number of hours.");
    const end = v.mode === "leave" ? v.at - mins.n : v.at + mins.n;
    if (end < 5 * 60 || end > 23 * 60) out.push("The journey happens between 05:00 and 23:00.");
    return out;
  },

  answer(v) {
    const mins = mul(tripHours(v), F(60)).n;
    return clock(v.mode === "leave" ? v.at - mins : v.at + mins);
  },

  // A second way: hours and minutes kept apart (the whole hours, then 60 × the decimal part), with a carry.
  check(v) {
    const hrs = tripHours(v);
    const whole = Math.floor(hrs.n / hrs.d);
    const rest = mul(F(hrs.n - whole * hrs.d, hrs.d), F(60)).n;
    let H = Math.floor(v.at / 60), M = v.at % 60;
    if (v.mode === "leave") { H -= whole; M -= rest; if (M < 0) { M += 60; H -= 1; } } else { H += whole; M += rest; if (M >= 60) { M -= 60; H += 1; } }
    return `${String(H).padStart(2, "0")}:${String(M).padStart(2, "0")}`;
  },

  key: (v) => `${v.mode}|${v.s}|${v.d}|${v.at}`,
  features: (v) => ({ mode: v.mode, mover: JOURNEYS[v.who][0], over: mul(tripHours(v), F(60)).n > 60 ? "over an hour" : "under an hour" }),

  card(v) {
    const [who, verb] = JOURNEYS[v.who];
    const hrs = tripHours(v);
    const it = who.startsWith("A ") ? "it" : who === "Jess" ? "she" : "he";
    const It = it[0].toUpperCase() + it.slice(1);
    const tbl = table(["Hours", "km"], [["1", String(v.s)], [h(cell(hrs)), String(v.d)]], [h(step(F(1), hrs))]);
    const ans = answerLine(journeyTime.answer(v), "", v.mode === "leave" ? "Latest time =" : "Arrives at");
    if (v.mode === "leave")
      return card([
        t(`${who} ${verb} ${v.d} km at an average speed of ${v.s} km/h. ${It} must arrive by ${clock(v.at)}. Work out the latest time ${it} can set off.`),
        working(10), tbl, ans,
      ]);
    return card([
      t(`${who} ${verb} ${v.d} km at an average speed of ${v.s} km/h. ${It} sets off at ${clock(v.at)}. Work out the time ${it} arrives.`),
      working(10), tbl, ans,
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.03-shape-measures                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// Rectangle sides of crates and boxes, m (as hundredths).
const SIDES_M = [20, 25, 30, 40, 50, 60, 75, 80, 120, 150, 160, 200] as const;
export type ShapeValues = {
  mode: "density" | "mass" | "pressure" | "length";
  mat: number;
  /** Cuboid edges in cm (density, mass) or rectangle sides in m × 100 (pressure, length). */
  e: number[];
  /** Weight in N (pressure, length). */
  force: number;
};
const SHAPE_MODES = ["density", "mass", "pressure", "length"] as const;
const vol = (v: ShapeValues) => v.e[0] * v.e[1] * v.e[2];
const rectArea = (v: ShapeValues) => F(v.e[0] * v.e[1], 10_000);

export const shapeMeasures: QuestionFamily<ShapeValues> = withHelp({
  id: "np17.03-shape-measures",
  version: 1,
  objective: "NP17.03",
  title: "Compound measures with a shape",
  levels: [
    { level: 1, name: "Density of a cuboid", adds: "Work out the volume first (length × width × height), then the ratio table." },
    { level: 2, name: "Mass of a cuboid", adds: "Volume first, then from 1 cm³ scale to the volume." },
    { level: 3, name: "Pressure on a rectangle", adds: "The area of the face on the floor first (sides in m), then scale the area to 1 m²." },
    { level: 4, name: "A missing length", adds: "Backwards: the area from the force and pressure, then the missing side (area ÷ the side given)." },
  ],

  draw(r, level) {
    const mode = SHAPE_MODES[level - 1];
    const mat = r.int(0, MATERIALS.length - 1);
    if (mode === "density" || mode === "mass") return { mode, mat, e: [r.int(2, 12), r.int(2, 10), r.int(1, 8)], force: 0 };
    const e = [r.pick(SIDES_M), r.pick(SIDES_M)];
    const p = r.pick([200, 250, 400, 500, 600, 750, 800, 1000, 1200, 1250, 1500, 2000, 2500, 3000, 4000, 5000]);
    const f = mul(F(e[0] * e[1], 10_000), F(p));
    if (f.d !== 1) return null;
    return { mode, mat, e, force: f.n };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== SHAPE_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.mode === "density" || v.mode === "mass") {
      const V = vol(v);
      const m = mul(dens(v.mat), F(V));
      if (!isShort(m, 1)) out.push("The mass has at most 1 decimal place.");
      if (m.n > 8000 * m.d || m.n < 5 * m.d) out.push("A cuboid a pupil could hold: 5 g to 8 kg.");
      if (new Set(v.e).size < 3) out.push("The three edges differ.");
      if (V === 1) out.push("The volume is not 1 cm³.");
      return out;
    }
    if (v.e[0] === v.e[1]) out.push("The face is a rectangle, not a square.");
    const A = rectArea(v);
    if (A.n === A.d) out.push("The area is not 1 m², so the ratio table never divides by 1.");
    if (!isShort(A, 2)) out.push("The area has at most 2 decimal places.");
    if (v.force < 100 || v.force > 3000) out.push("A crate or box weighs 100 N to 3000 N.");
    // A crate's weight per m² of floor stays believable: at most 5000 N/m² (a full crate of books).
    if (div(F(v.force), A).n > 5000) out.push("The pressure is believable for a crate.");
    return out;
  },

  answer(v) {
    if (v.mode === "density") return `${dec(dens(v.mat))} g/cm³`;
    if (v.mode === "mass") return `${dec(mul(dens(v.mat), F(vol(v))))} g`;
    if (v.mode === "pressure") return `${num(div(F(v.force), rectArea(v)).n)} N/m²`;
    return `${dec(F(v.e[1], 100))} m`;
  },

  // A second way: density from the base area and height in two steps (mass per cm² of base, then ÷ height); pressure
  // in cm²; the missing length back from force ÷ pressure ÷ the side given, worked in cm.
  check(v) {
    if (v.mode === "density" || v.mode === "mass") {
      // From the printed edges, mass and density: the volume layer by layer, the density by hundredths of a gram.
      let V = 0;
      for (let layer = 0; layer < v.e[2]; layer++) V += v.e[0] * v.e[1];
      if (v.mode === "mass") { const d = printed(dec(dens(v.mat))); let acc = F(0); for (let i = 0; i < V; i++) acc = add(acc, d); return `${dec(acc)} g`; }
      return `${dec(byHundredths(printed(dec(mul(dens(v.mat), F(vol(v))))), F(V)))} g/cm³`;
    }
    const cm2 = v.e[0] * v.e[1];
    const p = mul(F(v.force, cm2), F(10_000));
    if (v.mode === "pressure") return `${num(p.n)} N/m²`;
    const areaCm2 = mul(div(F(v.force), p), F(10_000));
    return `${dec(div(div(areaCm2, F(v.e[0])), F(100)))} m`;
  },

  key: (v) => `${v.mode}|${v.mode === "density" || v.mode === "mass" ? MATERIALS[v.mat][1] : ""}|${v.e.join("x")}|${v.force}`,
  features: (v) => ({ mode: v.mode, material: v.mode === "density" || v.mode === "mass" ? MATERIALS[v.mat][0] : "none" }),

  card(v) {
    if (v.mode === "density" || v.mode === "mass") {
      const [name] = MATERIALS[v.mat];
      const V = vol(v), d = dens(v.mat), m = mul(d, F(V));
      const size = `${v.e[0]} cm by ${v.e[1]} cm by ${v.e[2]} cm`;
      if (v.mode === "density")
        return card([
          t(`A solid cuboid of ${name} is ${size}. Its mass is ${dec(m)} g. Work out the density of the ${name}.`),
          working(12),
          table(["cm³", "g"], [[h(String(V)), cell(m)], ["1", h(cell(d))]], [h(step(F(V), F(1)))]),
          answerLine(dec(d), " g/cm³", "Density ="),
        ]);
      return card([
        t(`A solid cuboid of ${name} is ${size}. The density of ${name} is ${dec(d)} g/cm³. Work out the mass of the cuboid.`),
        working(12),
        table(["cm³", "g"], [["1", cell(d)], [h(String(V)), h(cell(m))]], [h(step(F(1), F(V)))]),
        answerLine(dec(m), " g", "Mass ="),
      ]);
    }
    const A = rectArea(v), p = div(F(v.force), A);
    const a = dec(F(v.e[0], 100)), b = dec(F(v.e[1], 100));
    if (v.mode === "pressure")
      return card([
        t(`A crate weighs ${num(v.force)} N. The face on the floor is a rectangle ${a} m by ${b} m. Work out the pressure on the floor. Give your answer in N/m².`),
        working(12),
        table(["m²", "N"], [[h(cell(A)), String(v.force)], ["1", h(String(p.n))]], [h(step(A, F(1)))]),
        answerLine(num(p.n), " N/m²", "Pressure ="),
      ]);
    return card([
      t(`A crate weighs ${num(v.force)} N. The pressure on the floor is ${num(p.n)} N/m². The face on the floor is a rectangle ${a} m wide. Work out its length.`),
      working(14),
      table(["m²", "N"], [["1", String(p.n)], [h(cell(A)), String(v.force)]], [h(step(F(1), A))]),
      answerLine(b, " m", "Length ="),
    ]);
  },
});
