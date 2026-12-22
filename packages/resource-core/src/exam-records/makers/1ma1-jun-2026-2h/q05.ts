/**
 * June 2026 2H Q5 (calculator): (a) a small number with two non-zero significant figures, given as an ordinary decimal
 * (five zeros after the point), written in standard form; (b) a satellite's distance for one orbit (3 s.f. × 10^4 km)
 * and its total distance over a whole number of days (4 s.f. × 10^7 km) are given: find the minutes one orbit takes.
 * Steps: orbits = total ÷ one orbit; minutes in the days = days × 24 × 60; minutes per orbit = minutes ÷ orbits.
 * Difficulty kept: (a) always × 10^−6 with two non-zero digits; (b) the orbit distance a.bc × 10^4 (last digit not 0),
 * the total exactly four significant figures × 10^7, the orbit count a whole 3-digit number, days 20 to 45, the answer
 * a whole number of minutes 87 to 129 (a believable low orbit, never the exam's 96) and a multiple of 3 so the hours
 * per orbit terminate (as 1.6), the speed 25 000 to 29 000 km per hour (the exam's is 28 000). The speed is not held
 * whole (holding it leaves five answers, mostly 120): only the scheme's distance-an-hour route meets it, on a
 * calculator. Each answer is drawn equally often.
 */
import { div, frac, fractionText, mul } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";
import { ordinaryText, sfFromOrdinary, sfText } from "../../../families/np14-standard-form";

type V = {
  /** (a): the digits of a/10 × 10^n, e.g. 45 for 4.5. */ a: number; n: number;
  /** (b): one orbit is dist × 100 km (dist = 448 for 4.48 × 10^4). */ dist: number;
  /** Orbits in the given days. */ orbits: number;
  days: number;
};

const NB = "\u00a0";
const tenths = (k: number) => `${Math.floor(k / 10)}.${k % 10}`;
const twoNonZero = (k: number) => Number.isInteger(k) && k >= 11 && k <= 99 && k % 10 !== 0;
/** 0.0000045 with the decimal digits grouped in threes, as the paper prints it (0.000 004 5). */
function smallText(v: V): string {
  const decimals = "0".repeat(-v.n - 1) + String(v.a);
  return `0.${(decimals.match(/.{1,3}/g) ?? []).join(NB)}`;
}
const smallPlain = (v: V) => `0.${"0".repeat(-v.n - 1)}${v.a}`;
const minutesAll = (v: V) => v.days * 24 * 60;
const totalKm = (v: V) => v.orbits * v.dist * 100;
const minutes = (v: V) => minutesAll(v) / v.orbits;
const kmPerHour = (v: V) => totalKm(v) / (v.days * 24);
/** The total's mantissa digits ("2016"). */
const totalDigits = (v: V) => String(totalKm(v)).replace(/0+$/, "");
/** A working value as a scheme prints it: whole or short decimals exactly, longer ones to 2 d.p. with "…". */
function shown(x: number): string {
  if (Number.isInteger(x)) return ordinaryText(String(x));
  const two = Math.round(x * 100);
  if (Math.abs(x * 100 - two) < 1e-9) return ordinaryText(String(two / 100));
  return `${ordinaryText(x.toFixed(2))}…`;
}
const sfOf = (km: number) => sfFromOrdinary(String(km));

/** Every (minutes, days, distance) that keeps the rules, grouped by the answer (never the exam's 96). */
let pool: Map<number, { days: number; orbits: number; dists: number[] }[]> | null = null;
function feasible() {
  if (pool) return pool;
  pool = new Map();
  for (let m = 87; m <= 129; m += 3) {
    if (m === 96) continue;
    for (let days = 20; days <= 45; days++) {
      if ((days * 1440) % m) continue;
      const orbits = (days * 1440) / m;
      const dists: number[] = [];
      for (let dist = 101; dist <= 999; dist++) if (!maker.problems({ a: 45, n: -6, dist, orbits, days }).length) dists.push(dist);
      if (dists.length) pool.set(m, [...(pool.get(m) ?? []), { days, orbits, dists }]);
    }
  }
  return pool;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q5",
  version: 1,
  title: "Small number in standard form; minutes per orbit from standard-form distances",
  draw: (r) => {
    const pool = feasible();
    const a = r.int(1, 9) * 10 + r.int(1, 9);
    // Each answer equally likely: the minutes first, then the days and distance that fit them.
    const byDays = pool.get(r.pick([...pool.keys()]))!;
    const { days, orbits, dists } = r.pick(byDays);
    return { a, n: -6, dist: r.pick(dists), orbits, days };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!twoNonZero(v.a)) out.push("Part (a)'s number needs two non-zero significant figures.");
    if (v.n !== -6) out.push("Part (a)'s power is not −6.");
    if (!Number.isInteger(v.dist) || v.dist < 101 || v.dist > 999 || v.dist % 10 === 0) out.push("One orbit's distance must be a.bc × 10^4 with a non-zero last digit.");
    if (!Number.isInteger(v.days) || v.days < 20 || v.days > 45) out.push("The days are not a whole number 20 to 45.");
    if (!Number.isInteger(v.orbits) || v.orbits < 100 || v.orbits > 999) out.push("The orbit count is not a whole 3-digit number.");
    const t = totalKm(v);
    if (t < 1e7 || t >= 1e8) out.push("The total distance is not × 10^7.");
    if (totalDigits(v).length !== 4) out.push("The total distance does not have exactly four significant figures.");
    const m = minutes(v);
    if (!Number.isInteger(m)) out.push("The minutes per orbit are not whole.");
    else {
      if (m < 87 || m > 129) out.push("The minutes per orbit are not 87 to 129 (a believable low orbit).");
      if (m % 3) out.push("The hours per orbit would not terminate (minutes not a multiple of 3).");
    }
    const s = kmPerHour(v);
    if (s < 25000 || s > 29000) out.push("The speed is not 25 000 to 29 000 km per hour (a believable low orbit).");
    return out;
  },
  answers: (v) => {
    // (a) read off the digits: point moves past the zeros. (b) orbits = total ÷ one; minutes in the days ÷ orbits.
    const nOrbits = div(frac(totalKm(v)), frac(v.dist * 100));
    return {
      "5a": sfText({ a: tenths(v.a), n: v.n }),
      "5b": fractionText(div(frac(v.days * 24 * 60), nOrbits)),
    };
  },
  // Second way: (a) the standard form read off the ordinary number's digit string; (b) through the speed: km per hour
  // = total ÷ hours, hours per orbit = one orbit ÷ speed, then × 60.
  checks: (v) => {
    const speed = div(frac(totalKm(v)), frac(v.days * 24));
    return {
      "5a": sfText(sfFromOrdinary(smallPlain(v))),
      "5b": fractionText(mul(div(frac(v.dist * 100), speed), frac(60))),
    };
  },
  key: (v) => `${v.a}|${v.n}|${v.dist}|${v.orbits}|${v.days}`,
  features: (v) => ({
    aForm: twoNonZero(v.a) && v.n === -6 ? "2 non-zero s.f., × 10^−6" : "other",
    orbitForm: v.dist % 10 && v.dist >= 101 && v.dist <= 999 ? "3 s.f. × 10^4" : "other",
    totalForm: `${totalDigits(v).length} s.f. × 10^${String(totalKm(v)).length - 1}`,
    orbitCount: Number.isInteger(v.orbits) && v.orbits >= 100 && v.orbits <= 999 ? "whole, 3 digits" : "other",
    answerType: Number.isInteger(minutes(v)) ? "whole minutes" : "other",
    hoursPerOrbit: Number.isInteger(minutes(v)) && minutes(v) % 3 === 0 ? "terminating" : "other",
  }),
  slots: (v) => {
    const m = minutes(v);
    const kmh = kmPerHour(v);
    const hours = fractionText(frac(m, 60));
    const hoursText = (() => { const [p, q] = hours.split("/"); return q ? String(Number(p) / Number(q)) : p; })();
    return {
      small: smallText(v),
      ansA: sfText({ a: tenths(v.a), n: v.n }),
      oneOrbit: sfText(sfOf(v.dist * 100)),
      total: sfText(sfOf(totalKm(v))),
      days: v.days,
      orbits: v.orbits,
      minsAll: ordinaryText(String(minutesAll(v))),
      hoursAll: v.days * 24,
      perDay: shown(totalKm(v) / v.days),
      perHour: shown(kmh),
      hoursPerOrbit: hoursText,
      ansB: m,
      lo: (m - 0.1).toFixed(1),
      hi: (m + 0.1).toFixed(1),
    };
  },
};
export default maker;
