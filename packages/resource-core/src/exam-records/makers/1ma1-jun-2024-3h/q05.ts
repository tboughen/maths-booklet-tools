/**
 * June 2024 3H Q5: two identical containers. The same mass of a first substance fills one exactly (its density given);
 * the same mass of a second substance leaves a given empty volume in the other. Find the second substance's density.
 * Three steps: container volume = mass ÷ density, second volume = container − empty space, density = mass ÷ that.
 * Difficulty kept: equal masses (whole hundreds of grams, 300 to 1200), a first density with one decimal place below 1
 * (never 0.5, where dividing is just doubling), a container volume in whole hundreds of cm³, a second volume in
 * multiples of 50 cm³ smaller than the empty space, and a whole-number answer of 2 or 3 (a real, salt-like density).
 */
import type { ExamMaker } from "../../maker";
import { div, frac, fractionText, mul, sub } from "../../../engine/fraction";

type V = { name: string; mass: number; d10: number; k: number };

const PEOPLE: Record<string, "He" | "She"> = {
  Habib: "He", Amir: "He", Ben: "He", Carlos: "He", Dev: "He", Femi: "He", Josh: "He", Omar: "He",
  Amy: "She", Bella: "She", Chloe: "She", Erin: "She", Hana: "She", Leah: "She", Maya: "She", Zara: "She",
};
const NAMES = Object.keys(PEOPLE);
const D10 = [4, 6, 7, 8, 9];
const K = [2, 3];

const tin = (v: V) => (10 * v.mass) / v.d10;
const salt = (v: V) => v.mass / v.k;
const space = (v: V) => tin(v) - salt(v);

function rules(v: V): string[] {
  const out: string[] = [];
  if (!NAMES.includes(v.name)) out.push("The name is not one of the list.");
  if (!Number.isInteger(v.mass) || v.mass % 100 !== 0 || v.mass < 300 || v.mass > 1200) out.push("The mass is not a whole hundred of grams from 300 to 1200.");
  if (!D10.includes(v.d10)) out.push("The first density is not 0.4, 0.6, 0.7, 0.8 or 0.9 g/cm³.");
  if (!K.includes(v.k)) out.push("The answer is not 2 or 3.");
  if (!Number.isInteger(tin(v)) || tin(v) % 100 !== 0) out.push("The tin's volume is not a whole hundred of cm³.");
  if (!Number.isInteger(salt(v)) || salt(v) % 50 !== 0) out.push("The salt's volume is not a multiple of 50 cm³.");
  if (!(space(v) > salt(v))) out.push("The empty space is not more than the salt's volume.");
  return out;
}

// Every set of numbers that keeps the rules (the name is drawn separately).
const POOL: Omit<V, "name">[] = [];
for (let mass = 300; mass <= 1200; mass += 100)
  for (const d10 of D10) for (const k of K) if (rules({ name: NAMES[0], mass, d10, k }).length === 0) POOL.push({ mass, d10, k });

const decimal = (d10: number) => `0.${d10}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q5",
  version: 1,
  // Only 2 and 3 are believable salt densities that keep a whole-number answer; about two in three variants give 2.
  maxAnswerShare: 0.7,
  title: "Density of a substance from a container of known volume",
  draw: (r) => {
    const n = r.pick(POOL);
    return { name: r.pick(NAMES), ...n };
  },
  problems: rules,
  answers: (v) => ({ "5": String(v.mass / (tin(v) - space(v))) }),
  // Second way, exact, from the printed numbers only (mass, flour density and empty space as the card shows them):
  // the salt fills (tin − space) ÷ tin of the tin with the same mass, so its density is the flour's density × tin ÷
  // (tin − space).
  checks: (v) => {
    const sl = maker.slots(v);
    const m = frac(Number(sl.mass));
    const d = frac(Math.round(Number(sl.density) * 10), 10);
    const t = div(m, d);
    const fill = sub(t, frac(Number(sl.space)));
    return { "5": fractionText(mul(d, div(t, fill))) };
  },
  key: (v) => `${v.mass}|${v.d10}|${v.k}`,
  features: (v) => ({
    steps: 3,
    masses: "equal, whole hundreds of grams",
    firstDensity: v.d10 > 0 && v.d10 < 10 && v.d10 !== 5 ? "one decimal place below 1, not 0.5" : "other",
    tinVolume: tin(v) % 100 === 0 ? "whole hundreds" : "other",
    space: space(v) > salt(v) && space(v) % 50 === 0 ? "multiple of 50, more than the salt" : "other",
    answer: K.includes(v.mass / salt(v)) ? "whole number 2 or 3" : "other",
  }),
  slots: (v) => ({
    name: v.name,
    He: PEOPLE[v.name] ?? "They",
    mass: String(v.mass),
    density: decimal(v.d10),
    space: String(space(v)),
    tin: String(tin(v)),
    salt: String(salt(v)),
    answer: String(v.k),
  }),
};
export default maker;
