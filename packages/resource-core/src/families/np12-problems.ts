/**
 * Question families for NP12.07 and NP12.08 (Year 8 "Compound measures", engine-first, 14 Dec 2026), writer C's part.
 * docs/content/QUESTION-ENGINE.md
 *
 * - np12.07-density: 1 Find the density · 2 Find the mass · 3 Find the volume.
 * - np12.08-pressure: 1 Find the pressure · 2 Find the force · 3 Find the area.
 *
 * Why not np17.02-density and np17.02-pressure (Year 10): their numbers are for a calculator (1775 ÷ 250, ÷ 0.08), and
 * no `where` pin makes them friendly. Here every number is friendly without a calculator:
 * - density: real materials whose density has one decimal place (aluminium 2.7 g/cm³), pieces of 2 to 500 cm³ and
 *   5 g to 5 kg; level 1 divides by a friendly volume (2 to 10, 20, 50, 100), level 2 multiplies by a friendly volume,
 *   level 3 finds a whole volume, through 10 or 100 cm³ when the volume is a multiple of them (× 10, then × 3);
 * - pressure: in N and m² (as most Edexcel pressure questions are: "newtons/m²"), believable objects (np12.06 and
 *   np17.02 objects, plus a storage tank, a shipping container, an elephant, a car and a digger); level 1 areas are
 *   whole or have a whole-number route to 1 m² (0.2 m² is × 5, 0.25 m² is × 4), pressures are friendly round numbers,
 *   level 3 areas are whole or one decimal place, through 0.1 m² unless they are 0.1, 0.2 or 0.5 m² (÷ 10, then × 3).
 *
 * School method (Hanley scheme, METHODS.md): a ratio table with two columns headed with the units (upright), the volume
 * (or area) to 1 first, the multiplier or divisor beside the arrow. Never a formula triangle. Ratio tables come from the
 * ratio-table Diagram Tool exactly as the NP17 and other NP12 families draw them.
 *
 * Template options, as the A4 and other NP12 families (./a4-helpers.ts): `help` "full" (the default: what the rate
 * means, and the table with the numbers the question gives; the answers and steps blank), "frame" (only the headings:
 * the pupil writes every number and step), "none" (working space; the whole table prints on the answers copy only);
 * `form` "card" or "part" (only the facts, under a booklet instruction: the answer line still names what is asked).
 * The values, key and answer of a seed never change with either. No starter form: ratio tables do not fit an A5 slot.
 *
 * Every answer is worked out twice: along the ratio table (exact fractions) and a second way from the printed numbers
 * only (tenths of a gram counted with whole numbers, repeated adding, counting up; pressures through cm²).
 */
import type { Card } from "../schema";
import type { Features, QuestionFamily } from "../engine/family";
import { compare, div, frac, mul, type Fraction } from "../engine/fraction";
import { checkA4Template, formOf, helpOf, type Help } from "./a4-helpers";
import { answerLine, card, num, working } from "./gm8-helpers";
import { cell, dec, fadeCard, h, isShort, step, t, table } from "./np17-review-helpers";

type Item = Card["items"][number];
const F = (n: number, d = 1) => frac(n, d);
const ONE = F(1);

/** A unit-headed ratio table faded to the help asked for (frame: headings only; none: answers copy only). */
function ratio(help: Help, columns: readonly string[], rows: readonly string[][], steps: readonly string[]): Item {
  return fadeCard(card([table(columns, rows, steps)]), help === "frame" ? "headings" : help).items[0];
}
/** The question text: the facts and the instruction, or only the facts in part form. */
const ask = (facts: string, instruction: string, template?: Card): Item => (formOf(template) === "part" ? t(facts) : t(`${facts} ${instruction}`));
/** A whole number or a short decimal read back exactly from its printed text ("2.7", "1 930"). */
export function readBack(s: string): Fraction {
  const [w, d = ""] = s.replace(/[^\d.]/g, "").split(".");
  return F(Number(w + d), 10 ** d.length);
}
/** A short decimal as BigInt tenths, from its printed text ("2.7" -> 27n, "54" -> 540n); refuses more than 1 dp. */
function tenthsOf(s: string): bigint {
  const [w, d = ""] = s.replace(/[^\d.]/g, "").split(".");
  if (d.length > 1) throw new Error(`"${s}" has more than one decimal place.`);
  return BigInt(w) * 10n + BigInt(d || "0");
}
/** BigInt tenths as printed text ("27" -> "2.7"). */
const fromTenths = (x: bigint) => dec(F(Number(x), 10));

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.07-density                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

// Real densities (g/cm³) with one decimal place, from np17.02-density's and np12.05's tables (one material for each
// density, so no two questions differ only in the name), and what a piece of it is called.
export const MATERIALS_8 = [
  ["aluminium", 2.7, "block"], ["iron", 7.9, "bar"], ["copper", 8.9, "block"], ["gold", 19.3, "bar"], ["silver", 10.5, "bar"],
  ["lead", 11.3, "block"], ["steel", 7.8, "bar"], ["zinc", 7.1, "block"], ["tin", 7.3, "block"], ["titanium", 4.5, "bar"],
  ["brass", 8.5, "block"], ["glass", 2.5, "piece"], ["concrete", 2.4, "block"], ["platinum", 21.4, "bar"], ["marble", 2.6, "piece"],
  ["brick", 1.9, "piece"], ["bronze", 8.8, "block"], ["candle wax", 0.9, "block"], ["pine", 0.5, "block"], ["rubber", 1.2, "block"],
] as const;
// Volumes (cm³) for each level: level 1 divides by them, so 2 to 10 or 20, 50, 100; level 2 multiplies by them; level 3
// finds them, in one step (2 to 10, 100) or two (× 10 or × 100, then × 2 to × 5).
export const DENSITY_VOLUMES: readonly (readonly number[])[] = [
  [2, 3, 4, 5, 6, 8, 10, 20, 50, 100],
  [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 30, 40, 50, 60, 80, 100, 200, 300, 400, 500],
  [2, 3, 4, 5, 6, 8, 10, 20, 30, 40, 50, 100, 200, 300, 400, 500],
];
export type DensityValues = { mode: "density" | "mass" | "volume"; mat: number; vol: number };
const DENSITY_MODES = ["density", "mass", "volume"] as const;
const densOf = (mat: number) => F(Math.round(MATERIALS_8[mat][1] * 10), 10);
const massOf = (v: { mat: number; vol: number }) => mul(densOf(v.mat), F(v.vol));

/** Level 3's route from 1 cm³ to the volume: one step, or through 10 (or 100) cm³ first. */
export function volumeRoute(vol: number): { via: number | null; steps: string[] } {
  if (vol <= 10 || vol === 100) return { via: null, steps: [`× ${vol}`] };
  const via = vol < 100 ? 10 : 100;
  return { via, steps: [`× ${via}`, `× ${vol / via}`] };
}

export const np1207Density: QuestionFamily<DensityValues> = {
  id: "np12.07-density",
  version: 1,
  objective: "NP12.07",
  title: "Simple density problems",
  levels: [
    { level: 1, name: "Find the density", adds: "Mass and volume given: scale the volume to 1 cm³ (a friendly divisor)." },
    { level: 2, name: "Find the mass", adds: "Density and volume given: from 1 cm³, scale up to the volume." },
    { level: 3, name: "Find the volume", adds: "Density and mass given: from 1 cm³, find the volume that gives the mass." },
  ],

  draw(r, level) {
    return { mode: DENSITY_MODES[level - 1], mat: r.int(0, MATERIALS_8.length - 1), vol: r.pick(DENSITY_VOLUMES[level - 1]) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== DENSITY_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (!DENSITY_VOLUMES[level - 1].includes(v.vol)) out.push("The volume is a friendly one for the level.");
    const m = massOf(v);
    if (!isShort(m, 1)) out.push("The mass is whole or has one decimal place.");
    if (compare(m, F(5)) < 0) out.push("The piece has a mass of at least 5 g.");
    if (compare(m, F(5000)) > 0) out.push("A piece a pupil could hold: at most 5 kg.");
    if (v.mode === "density" && v.vol >= 20 && m.d !== 1) out.push("Dividing by 20, 50 or 100: the mass is whole.");
    return out;
  },

  // Along the ratio table: ÷ the volume to 1 cm³, × the volume from 1 cm³, or the volume the steps reach.
  answer(v) {
    const d = densOf(v.mat);
    if (v.mode === "density") return `${dec(div(massOf(v), F(v.vol)))} g/cm³`;
    if (v.mode === "mass") return `${dec(mul(d, F(v.vol)))} g`;
    const { steps } = volumeRoute(v.vol);
    const reached = steps.reduce((x, s) => x * Number(s.slice(2)), 1);
    return `${reached} cm³`;
  },

  // A second way, from the printed numbers only, in whole tenths of a gram (BigInt): the density is the mass's tenths
  // ÷ the volume; the mass is the density added up once for each cm³; the volume counts cm³ until the mass is reached.
  check(v) {
    const d = tenthsOf(dec(densOf(v.mat))), m = tenthsOf(dec(massOf(v)));
    if (v.mode === "density") return m % BigInt(v.vol) ? "not tenths" : `${fromTenths(m / BigInt(v.vol))} g/cm³`;
    if (v.mode === "mass") { let acc = 0n; for (let i = 0; i < v.vol; i++) acc += d; return `${fromTenths(acc)} g`; }
    let k = 0, acc = 0n;
    while (acc < m && k < 10_000) { k++; acc += d; }
    return acc === m ? `${k} cm³` : "not whole";
  },

  key: (v) => `${v.mode}|${MATERIALS_8[v.mat][1]}|${v.vol}`,
  features(v): Features {
    return { mode: v.mode, material: MATERIALS_8[v.mat][0], floats: MATERIALS_8[v.mat][1] < 1 ? "floats" : "sinks", steps: v.mode === "volume" ? volumeRoute(v.vol).steps.length : 1 };
  },

  card(v, template) {
    const help = helpOf(template);
    const [name, , noun] = MATERIALS_8[v.mat];
    const d = densOf(v.mat), m = massOf(v);
    const piece = `A ${noun} of ${name}`;
    const cols = ["cm³", "g"];
    const space = working(help === "none" ? 14 : 8);
    if (v.mode === "density")
      return card([
        ask(`${piece} has a mass of ${dec(m)} g and a volume of ${v.vol} cm³.`, `Work out the density of the ${name}.`, template),
        ...(help === "full" ? [t("The density in g/cm³ is the mass of 1 cm³.")] : []),
        space,
        ratio(help, cols, [[String(v.vol), cell(m)], ["1", h(cell(d))]], [h(step(F(v.vol), ONE))]),
        answerLine(dec(d), " g/cm³", "Density ="),
      ]);
    const facts = `The density of ${name} is ${dec(d)} g/cm³.`;
    const meaning: Item[] = help === "full" ? [t(`${dec(d)} g/cm³ means ${dec(d)} g in 1 cm³.`)] : [];
    if (v.mode === "mass")
      return card([
        ask(`${facts} ${piece} has a volume of ${v.vol} cm³.`, `Work out the mass of the ${noun}.`, template),
        ...meaning, space,
        ratio(help, cols, [["1", cell(d)], [String(v.vol), h(cell(m))]], [h(step(ONE, F(v.vol)))]),
        answerLine(dec(m), " g", "Mass ="),
      ]);
    const { via, steps } = volumeRoute(v.vol);
    const rows = via ? [["1", cell(d)], [String(via), h(cell(mul(d, F(via))))], [h(String(v.vol)), cell(m)]] : [["1", cell(d)], [h(String(v.vol)), cell(m)]];
    return card([
      ask(`${facts} ${piece} has a mass of ${dec(m)} g.`, `Work out the volume of the ${noun}.`, template),
      ...meaning, space,
      ratio(help, cols, rows, steps.map(h)),
      answerLine(String(v.vol), " cm³", "Volume ="),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np12.08-pressure                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

// [what presses on the ground, how it is on the ground, force range (N), areas in contact with the ground (m², as
// hundredths), pressure range (N/m²), the round number every pressure is a multiple of]: np12.06's and np17.02's
// objects (a person stands at about 700 N on 0.05 m²), plus Edexcel's storage tank and shipping container.
export const OBJECTS_8 = [
  ["A box", "stands on", 50, 800, [10, 20, 25, 30, 40, 50, 60], 500, 5000, 100],
  ["A crate", "stands on", 200, 3000, [20, 25, 40, 50, 60, 80, 120, 150, 180, 200, 220, 240, 250, 300], 500, 6000, 100],
  ["A fridge", "stands on", 500, 1200, [20, 25, 30, 40, 50, 60], 1000, 4000, 100],
  ["A wardrobe", "stands on", 400, 1500, [20, 25, 30, 40, 50, 60, 70], 800, 4000, 100],
  ["A sofa", "stands on", 300, 1000, [20, 25, 30, 40, 50, 60, 70, 80, 90], 400, 2000, 100],
  ["A statue", "stands on", 1000, 5000, [20, 25, 30, 40, 50, 60, 80, 120, 130, 150, 160, 200], 2000, 25_000, 500],
  ["A person", "stands on", 400, 1000, [4, 5], 8000, 25_000, 500],
  ["A storage tank", "stands on", 5000, 40_000, [120, 140, 150, 200, 250, 300, 350, 400, 420, 480, 500, 600, 700, 800, 900], 1000, 5000, 250],
  ["A shipping container", "is placed on", 20_000, 300_000, [1000, 1200, 1400, 1500, 1600, 1800, 2000, 2200, 2400, 2500, 2800, 3000, 3200, 3500, 4000], 1000, 10_000, 500],
  ["An elephant", "stands on", 30_000, 60_000, [30, 40, 50, 60, 70, 80], 50_000, 120_000, 2000],
  ["A car", "is parked on", 8000, 20_000, [5, 10, 20], 50_000, 250_000, 5000],
  ["A digger", "is parked on", 50_000, 200_000, [200, 250, 280, 300, 320, 350, 400, 450, 500, 550, 650], 20_000, 60_000, 5000],
] as const;
export type PressureValues = { mode: "pressure" | "force" | "area"; thing: number; /** N/m² */ p: number; /** m² × 100 */ a: number };
const PRESSURE_MODES = ["pressure", "force", "area"] as const;
const areaOf = (v: { a: number }) => F(v.a, 100);
const forceOf = (v: { p: number; a: number }) => mul(F(v.p), areaOf(v));
/**
 * Level 1 areas reach 1 m² in one whole-number step: whole areas (÷ 3) or 1 ÷ a whole number (0.25 m² is × 4). Above
 * 10 m² only multiples of 10 m² (÷ 20, ÷ 30), never ÷ 14 or ÷ 28.
 */
const friendlyToOne = (a: number) => (a % 100 === 0 && (a <= 1000 || a % 1000 === 0)) || 100 % a === 0;
const areasFor = (thing: number, level: number) =>
  (OBJECTS_8[thing][4] as readonly number[]).filter((a) => (level === 1 ? friendlyToOne(a) : level === 3 ? a % 10 === 0 : true));

/**
 * Level 3's route from 1 m² to the area (m² × 100): one step for a whole area or 0.1, 0.2 or 0.5 m² (÷ 10, ÷ 5, ÷ 2);
 * any other one-decimal area goes through 0.1 m² first (÷ 10, then × 3), as np12.07's volumes go through 10 cm³.
 */
export function areaRoute(a: number): { via: boolean; steps: string[] } {
  const A = F(a, 100);
  if (a % 100 === 0 || a === 10 || a === 20 || a === 50) return { via: false, steps: [step(ONE, A)] };
  return { via: true, steps: ["÷ 10", `× ${a / 10}`] };
}

export const np1208Pressure: QuestionFamily<PressureValues> = {
  id: "np12.08-pressure",
  version: 1,
  objective: "NP12.08",
  title: "Simple pressure problems",
  levels: [
    { level: 1, name: "Find the pressure", adds: "Force and area given: scale the area to 1 m²." },
    { level: 2, name: "Find the force", adds: "Pressure and area given: from 1 m², scale to the area." },
    { level: 3, name: "Find the area", adds: "Pressure and force given: from 1 m², find the area that gives the force." },
  ],

  draw(r, level) {
    // Only objects with an area for the level (a person's 0.05 m² of shoe is no level 3 answer). Level 3's answer is
    // the area, so it picks the area first (each answer as likely as another), then an object that has it.
    const things = OBJECTS_8.map((_, i) => i).filter((i) => areasFor(i, level).length);
    let thing: number, a: number;
    if (level === 3) {
      a = r.pick([...new Set(things.flatMap((i) => areasFor(i, 3)))].sort((x, y) => x - y));
      thing = r.pick(things.filter((i) => areasFor(i, 3).includes(a)));
    } else {
      thing = r.pick(things);
      a = r.pick(areasFor(thing, level));
    }
    // Then a round pressure that gives a believable weight on that area (so 0.2 m² is as likely as 0.5 m²).
    const [, , flo, fhi, , plo, phi, ps] = OBJECTS_8[thing];
    const lo = Math.ceil(Math.max(plo, (flo * 100) / a) / ps), hi = Math.floor(Math.min(phi, (fhi * 100) / a) / ps);
    if (lo > hi) return null;
    return { mode: PRESSURE_MODES[level - 1], thing, p: ps * r.int(lo, hi), a };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== PRESSURE_MODES[level - 1]) out.push("The question type belongs to another level.");
    const [, , flo, fhi, , plo, phi, ps] = OBJECTS_8[v.thing];
    if (!areasFor(v.thing, level).includes(v.a)) out.push("The area is believable for the object and friendly for the level.");
    if (v.a === 100) out.push("The area is not 1 m², so the ratio table never divides or multiplies by 1.");
    if (v.p < plo || v.p > phi || v.p % ps !== 0) out.push("The pressure is a round number, believable for the object.");
    const f = forceOf(v);
    if (f.d !== 1 || f.n % 10 !== 0) out.push("The force is a whole number of tens of newtons.");
    if (compare(f, F(flo)) < 0 || compare(f, F(fhi)) > 0) out.push("The weight is believable for the object.");
    if (level === 3 && !isShort(areaOf(v), 1)) out.push("The area is whole or has one decimal place.");
    if (level === 1 && v.a > 1000 && v.p % 1000 !== 0) out.push("Dividing by more than 10 m²: the pressure is a whole number of thousands.");
    return out;
  },

  // Along the ratio table: the area to 1 m² (pressure), 1 m² to the area (force), or the area itself (the table's end).
  answer(v) {
    const A = areaOf(v), f = forceOf(v);
    if (v.mode === "pressure") return `${dec(div(f, A))} N/m²`;
    if (v.mode === "force") return `${dec(f)} N`;
    return `${dec(div(f, F(v.p)))} m²`;
  },

  // A second way, from the printed numbers in cm² (1 m² = 10 000 cm²), whole numbers only (BigInt): the force on 1 cm²
  // × 10 000; the pressure ÷ 10 000 × the cm²; the area by counting up in tenths of a square metre.
  check(v) {
    const fN = BigInt(readBack(dec(forceOf(v))).n), cm2 = BigInt(v.a) * 100n, p = BigInt(readBack(num(v.p)).n);
    if (v.mode === "pressure") return (fN * 10_000n) % cm2 ? "not whole" : `${num(Number((fN * 10_000n) / cm2))} N/m²`;
    if (v.mode === "force") return (p * cm2) % 10_000n ? "not whole" : `${num(Number((p * cm2) / 10_000n))} N`;
    let k = 0n;
    while (k * p < fN * 10n && k < 100_000n) k++;
    return k * p === fN * 10n ? `${dec(F(Number(k), 10))} m²` : "not tenths";
  },

  // Finding the area, the object and the area are the question: a car on 0.1 m² at 105 000 or 115 000 N/m² is the
  // same question ÷ 10, so a set never has both.
  key: (v) => (v.mode === "area" ? `${v.mode}|${v.a}` : `${v.mode}|${v.p}|${v.a}`),
  features(v): Features {
    return { mode: v.mode, thing: OBJECTS_8[v.thing][0], size: v.a < 100 ? "under 1 m²" : "over 1 m²", steps: v.mode === "area" ? areaRoute(v.a).steps.length : 1 };
  },

  card(v, template) {
    const help = helpOf(template);
    const [thing, on] = OBJECTS_8[v.thing];
    const A = areaOf(v), f = forceOf(v);
    const cols = ["m²", "N"];
    const space = working(help === "none" ? 14 : 8);
    const contact = `The area in contact with the ground is ${dec(A)} m².`;
    const pressureIs = `The pressure on the ground is ${num(v.p)} N/m².`;
    const meaning: Item[] = help === "full" ? [t(`${num(v.p)} N/m² means ${num(v.p)} N on 1 m².`)] : [];
    if (v.mode === "pressure")
      return card([
        ask(`${thing} exerts a force of ${dec(f)} N on the ground. ${contact}`, "Work out the pressure on the ground. Give your answer in N/m².", template),
        ...(help === "full" ? [t("The pressure in N/m² is the force on 1 m².")] : []),
        space,
        ratio(help, cols, [[cell(A), cell(f)], ["1", h(String(v.p))]], [h(step(A, ONE))]),
        answerLine(num(v.p), " N/m²", "Pressure ="),
      ]);
    if (v.mode === "force")
      return card([
        ask(`${thing} ${on} the ground. ${contact} ${pressureIs}`, "Work out the force on the ground.", template),
        ...meaning, space,
        ratio(help, cols, [["1", String(v.p)], [cell(A), h(cell(f))]], [h(step(ONE, A))]),
        answerLine(dec(f), " N", "Force ="),
      ]);
    const { via, steps } = areaRoute(v.a);
    const tenth = F(1, 10);
    const rows = via ? [["1", String(v.p)], [cell(tenth), h(cell(mul(F(v.p), tenth)))], [h(cell(A)), cell(f)]] : [["1", String(v.p)], [h(cell(A)), cell(f)]];
    return card([
      ask(`${thing} exerts a force of ${dec(f)} N on the ground. ${pressureIs}`, "Work out the area in contact with the ground.", template),
      ...meaning, space,
      ratio(help, cols, rows, steps.map(h)),
      answerLine(dec(A), " m²", "Area ="),
    ]);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const NP12_PROBLEMS = [np1207Density, np1208Pressure] as unknown as QuestionFamily<never>[];
