/**
 * Question families for NP17.14 and NP17.15 (Year 10 Higher): more complex pressure and speed problems.
 * School method (Hanley scheme, compound measures): a ratio table with the units as its headings (printed upright,
 * never as italic letters), area or time scaled to 1 first, the divisor or multiplier beside the arrow. The tables
 * follow the NP17 booklets (NP17/NP17.13-booklet/source.py): pressure tables are an empty table for pupils with the
 * whole table on the answers copy; speed tables are blank paper of the table's size (answer only). Compound units
 * print upright: N/m², km/h. Answers are exact (worked in fractions), whole numbers or one decimal place.
 *
 * - np17.14-pressure: under the legs, on a face of a cuboid, the weight from the pressure, then areas in cm².
 * Speed answers are whole numbers or exactly one decimal place on purpose (Higher, calculator: Edexcel accepts
 *   1 dp); pin `where: { whole: "whole" }` for a non-calculator question.
 * - np17.15-speed: average speed over two parts at given speeds, then over parts timed in minutes, then a part's
 *   speed from the average.
 */
import type { QuestionFamily } from "../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { answerLine, card, num, text, working } from "./gm8-helpers";
import { withNarrowStarter } from "./np17-review-helpers";

type Item = Card["items"][number];
const NB = "\u00a0";
/** Keeps a number with its unit ("360 N", "0.1 m", "48 km/h"). */
const units = (s: string) => s.replace(/(\d) (N\/m²|N\/cm²|km\/h|m²|cm²|km|cm|m|N|hours?|minutes)(?![\w/²])/g, `$1${NB}$2`);
const t = (s: string) => text(units(s));

/** An exact fraction as a decimal ("0.0025"), for denominators made of 2s and 5s; throws otherwise. */
export function decimalText(f: Fraction): string {
  for (let dp = 0; dp <= 6; dp++) {
    const scaled = mul(f, frac(10 ** dp));
    if (scaled.d === 1) {
      const s = String(Math.abs(scaled.n)).padStart(dp + 1, "0");
      const out = dp ? `${s.slice(0, -dp)}.${s.slice(-dp)}` : s;
      return (f.n < 0 ? "−" : "") + out;
    }
  }
  throw new Error(`${f.n}/${f.d} is not a short decimal.`);
}
/** A printed decimal ("0.0025") read back digit by digit as an exact fraction. */
function readDecimalText(s: string): Fraction {
  const [w, d = ""] = s.split(".");
  return frac(Number(w) * 10 ** d.length + (d ? Number(d) : 0), 10 ** d.length);
}
const isShort = (f: Fraction, dp: number) => mul(f, frac(10 ** dp)).d === 1;
const dec = (f: Fraction) => num(Number(decimalText(f)));

// Ratio-table cells hold exact numbers ("40000"); the ratio table tool prints them grouped ("40 000", Tim 10 Dec 2026).
// Card text and answers use num(), which groups too.
/** A ratio table whose headings are units, as booklib.unit_ratio draws it. "[x]" cells and steps are hidden. */
export function unitRatio(columns: readonly string[], rows: readonly string[][], steps: readonly string[], answerOnly = false): Item {
  const headings = columns.map((c) => {
    const hide = c.startsWith("[") && c.endsWith("]");
    const txt = (hide ? c.slice(1, -1) : c).replace("²", "^2").replace("³", "^3");
    return { text: txt, italic: false, direction: "none", ...(hide ? { hidden: true } : {}) };
  });
  return { type: "diagram", diagram: { tool: "ratio-table", spec: { headings, table: rows, steps, ...(answerOnly ? { answerOnly: true } : {}) } } } as unknown as Item;
}
const h = (x: string) => `[${x}]`;

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.14-pressure                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

const FURNITURE = ["table", "bench", "cabinet", "chair", "cupboard", "desk", "stool", "bed"] as const;
const BOXES = ["crate", "box", "block", "chest"] as const;
// Leg ends and box faces (cm): sizes a booklet uses.
const LEG_CM = [5, 10, 15, 20, 25] as const; // table and chair leg ends are at most 25 cm across
const BOX_M = [frac(1, 5), frac(2, 5), frac(1, 2), frac(1), frac(3, 2), frac(2), frac(5, 2), frac(3)] as const;
const FACE_CM = [10, 20, 25, 30, 40, 50, 60, 80] as const;

export type PressureValues = {
  mode: "legs" | "face" | "force" | "cm";
  thing: number;
  /** Weight (force) in N. */
  weight: number;
  /** Legs: how many, and one leg end's sides in cm. */
  legs?: number;
  sides: number[];
  /** Face: the cuboid's three edges in m (as [n, d] pairs) and which face it stands on. */
  edges?: [number, number][];
  face?: "smallest" | "largest";
};
const MODES = ["legs", "face", "force", "cm"] as const;
const edgeF = (e: [number, number]) => frac(e[0], e[1]);

/** The area in m², exactly. */
function areaM2(v: PressureValues): Fraction {
  if (v.mode === "face") {
    const es = (v.edges ?? []).map(edgeF).sort((a, b) => a.n * b.d - b.n * a.d);
    return v.face === "smallest" ? mul(es[0], es[1]) : mul(es[1], es[2]);
  }
  const one = frac(v.sides[0] * v.sides[1], 10_000);
  return v.mode === "cm" ? one : mul(one, frac(v.legs ?? 1));
}
const pressureOf = (v: PressureValues) => div(frac(v.weight), areaM2(v));
const metres = (cm: number) => decimalText(frac(cm, 100));

export const pressure: QuestionFamily<PressureValues> = withNarrowStarter({
  id: "np17.14-pressure",
  version: 3, // 10 Dec: areas at most 2 decimal places in m² (v2: no 1 m² areas, leg ends at most 25 cm)
  objective: "NP17.14",
  title: "Pressure problems",
  levels: [
    { level: 1, name: "Under the legs", adds: "Find one leg's area, then the total area for all the legs, then scale the area to 1 m²." },
    { level: 2, name: "A face of a cuboid", adds: "Choose the face it stands on (smallest or largest) and work out that face's area first." },
    { level: 3, name: "Weight from pressure", adds: "Backwards: the pressure is the force on 1 m², so scale up to the total area to find the weight." },
    { level: 4, name: "Areas in cm²", adds: "The sides are in cm: change the area to m² (10 000 cm² = 1 m²) before the ratio table." },
  ],

  draw(r, level) {
    const mode = MODES[level - 1];
    const sides = [r.pick(LEG_CM), r.pick(LEG_CM)];
    if (mode === "legs" || mode === "force") {
      const legs = r.int(3, 4);
      const area = frac(legs * sides[0] * sides[1], 10_000);
      const p = r.pick([500, 1000, 1500, 2000, 2500, 4000, 5000, 6000, 7500, 8000, 10_000, 12_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000]);
      const w = mul(area, frac(p));
      if (w.d !== 1) return null;
      return { mode, thing: r.int(0, FURNITURE.length - 1), weight: w.n, legs, sides };
    }
    if (mode === "face") {
      const picks = r.shuffle(BOX_M.map((_, i) => i)).slice(0, 3).map((i) => BOX_M[i]);
      const edges = picks.map((f) => [f.n, f.d] as [number, number]);
      const face = r.pick(["smallest", "largest"] as const);
      const v: PressureValues = { mode, thing: r.int(0, BOXES.length - 1), weight: 0, sides: [], edges, face };
      const p = r.pick([100, 200, 250, 300, 400, 500, 600, 750, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000]);
      const w = mul(areaM2(v), frac(p));
      if (w.d !== 1) return null;
      return { ...v, weight: w.n };
    }
    const face = [r.pick(FACE_CM), r.pick(FACE_CM)];
    const p = r.pick([200, 250, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000]);
    const w = mul(frac(face[0] * face[1], 10_000), frac(p));
    if (w.d !== 1) return null;
    return { mode, thing: r.int(0, BOXES.length - 1), weight: w.n, sides: face };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.weight < 20 || v.weight > 5000) out.push("The weight is believable: 20 N to 5000 N.");
    if ((v.mode === "legs" || v.mode === "force") && (v.weight < 50 || v.weight > 3000)) out.push("Furniture weighs 50 N to 3000 N.");
    const p = pressureOf(v);
    if (p.d !== 1) out.push("The pressure is a whole number of N/m².");
    if (v.mode === "face") {
      const es = (v.edges ?? []).map(edgeF);
      if (new Set(es.map((e) => `${e.n}/${e.d}`)).size !== 3) out.push("The three edges differ, so there is one smallest and one largest face.");
    }
    if (v.mode === "cm" && v.sides[0] === v.sides[1]) out.push("The face is a rectangle, not a square, so both sides are read.");
    if (!isShort(areaM2(v), 2)) out.push("The area in m² has at most 2 decimal places, so Year 10 can divide by it.");
    if ((v.mode === "legs" || v.mode === "force") && !isShort(frac(v.sides[0] * v.sides[1], 10_000), 2)) out.push("One leg's area has at most 2 decimal places in m².");
    const area = areaM2(v);
    if (area.n === area.d) out.push("The area is not exactly 1 m², so the ratio table never divides or multiplies by 1.");
    return out;
  },

  answer: (v) => (v.mode === "force" ? `${num(v.weight)} N` : `${num(pressureOf(v).n)} N/m²`),

  // A second way: the area in cm² (whole numbers), the pressure in N/cm², then × 10 000 for N/m². Backwards, from
  // the printed values only: the pressure printed × the leg area printed × the number of legs.
  check(v) {
    if (v.mode === "force") {
      const printedPressure = frac(Number(num(pressureOf(v).n).replace(/\D/g, "")));
      const printedLeg = readDecimalText(decimalText(frac(v.sides[0] * v.sides[1], 10_000)));
      const w = mul(mul(printedPressure, printedLeg), frac(v.legs ?? 1));
      return w.d === 1 ? `${num(w.n)} N` : "not whole";
    }
    let cm2: number;
    if (v.mode === "face") {
      const es = (v.edges ?? []).map((e) => (e[0] * 100) / e[1]).sort((a, b) => a - b);
      cm2 = v.face === "smallest" ? es[0] * es[1] : es[1] * es[2];
    } else cm2 = v.sides[0] * v.sides[1] * (v.mode === "cm" ? 1 : v.legs ?? 1);
    const perCm2 = frac(v.weight, cm2);
    const perM2 = mul(perCm2, frac(10_000));
    return perM2.d === 1 ? `${num(perM2.n)} N/m²` : "not whole";
  },

  key: (v) => `${v.mode}|${v.weight}|${v.legs ?? ""}|${v.sides.join("x")}|${(v.edges ?? []).map((e) => e.join("/")).join("x")}|${v.face ?? ""}`,
  features: (v) => ({ mode: v.mode, legs: v.legs ?? 0, face: v.face ?? "none", square: v.sides.length === 2 && v.sides[0] === v.sides[1] ? "square" : "oblong" }),

  card(v) {
    const area = areaM2(v), p = pressureOf(v);
    const areaText = decimalText(area);
    const tableP = unitRatio([h("m²"), h("N")], [[h(areaText), h(String(v.weight))], [h("1"), h(String(p.n))]], [h(`÷ ${areaText}`)]);
    const ask = "Work out the pressure. Give your answer in N/m².";
    if (v.mode === "legs") {
      const thing = FURNITURE[v.thing];
      return card([
        t(`A ${thing} weighs ${num(v.weight)} N. It stands on ${v.legs} legs. The end of each leg is ${metres(v.sides[0])} m by ${metres(v.sides[1])} m. Work out the pressure under the legs. Give your answer in N/m².`),
        working(10), tableP, answerLine(num(p.n), " N/m²", "Pressure ="),
      ]);
    }
    if (v.mode === "force") {
      const thing = FURNITURE[v.thing];
      const one = decimalText(frac(v.sides[0] * v.sides[1], 10_000));
      return card([
        t(`A ${thing} stands on ${v.legs} legs. The end of each leg has an area of ${one} m². The pressure under the legs is ${num(p.n)} N/m². Work out the weight of the ${thing}.`),
        working(10),
        unitRatio([h("m²"), h("N")], [[h("1"), h(String(p.n))], [h(areaText), h(String(v.weight))]], [h(`× ${areaText}`)]),
        answerLine(num(v.weight), " N", "Weight ="),
      ]);
    }
    if (v.mode === "face") {
      const es = (v.edges ?? []).map((e) => decimalText(edgeF(e)));
      return card([
        t(`A ${BOXES[v.thing]} is a cuboid ${es[0]} m by ${es[1]} m by ${es[2]} m. It weighs ${num(v.weight)} N. It stands on its ${v.face} face. Work out the pressure on the floor. Give your answer in N/m².`),
        working(10), tableP, answerLine(num(p.n), " N/m²", "Pressure ="),
      ]);
    }
    return card([
      t(`A ${BOXES[v.thing]} weighs ${num(v.weight)} N. The face it stands on is a rectangle ${v.sides[0]} cm by ${v.sides[1]} cm. ${ask}`),
      working(12), tableP, answerLine(num(p.n), " N/m²", "Pressure ="),
    ]);
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/* np17.15-speed                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

// [who, verb (present for level 1 sentences), speed range km/h]
// Realistic speeds for each mover (km/h): every speed printed or asked for stays inside its mover's range.
const MOVERS = [["Ali", "drives", 30, 120], ["A train", "goes", 60, 150], ["Jess", "cycles", 12, 35], ["Sam", "runs", 8, 20], ["A bus", "travels", 20, 80], ["Kai", "drives", 30, 120], ["Mia", "walks", 3, 6]] as const;

export type SpeedValues = {
  mode: "speeds" | "minutes" | "backwards";
  who: number;
  /** Distances of the two parts (km). */
  d: [number, number];
  /** Level 1: the speeds of the two parts (km/h). Level 3: the first part's speed, and the average. */
  s: [number, number];
  /** Level 2: the times of the two parts in minutes. */
  m: [number, number];
};
const SPEED_MODES = ["speeds", "minutes", "backwards"] as const;

/** Times of the two parts in hours, exactly. */
function times(v: SpeedValues): [Fraction, Fraction] {
  if (v.mode === "minutes") return [frac(v.m[0], 60), frac(v.m[1], 60)];
  const t1 = frac(v.d[0], v.s[0]);
  if (v.mode === "speeds") return [t1, frac(v.d[1], v.s[1])];
  return [t1, sub(frac(v.d[0] + v.d[1], v.s[1]), t1)];
}
/** The speed asked for: the average (levels 1, 2) or the second part's (level 3). */
function asked(v: SpeedValues): Fraction {
  const [t1, t2] = times(v);
  if (v.mode === "backwards") return div(frac(v.d[1]), t2);
  return div(frac(v.d[0] + v.d[1]), add(t1, t2));
}
const minutesText = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} hour${m >= 120 ? "s" : ""}${m % 60 ? ` ${m % 60} minutes` : ""}` : `${m} minutes`);

export const speed: QuestionFamily<SpeedValues> = withNarrowStarter({
  id: "np17.15-speed",
  version: 2, // 10 Dec: realistic speeds for each mover (walkers too), level 3 times differ and are at least half an hour
  objective: "NP17.15",
  title: "Average speed problems",
  levels: [
    { level: 1, name: "Two parts, two speeds", adds: "Find each part's time first, then total distance over total time, with time scaled to 1 hour." },
    { level: 2, name: "Times in minutes", adds: "The parts are timed in minutes: change the total time to hours before the ratio table." },
    { level: 3, name: "A part from the average", adds: "Backwards: the total time from the average speed, take away the first part's time, then the second part's speed." },
  ],

  draw(r, level) {
    const mode = SPEED_MODES[level - 1];
    const who = r.int(0, MOVERS.length - 1);
    const [, , lo, hi] = MOVERS[who];
    const sp = () => r.int(lo, hi);
    if (mode === "minutes") {
      const m: [number, number] = [5 * r.int(2, 18), 5 * r.int(2, 18)];
      // A speed that makes a whole number of km in its time, so walkers and runners work as well as cars.
      const fit = (mins: number) => {
        const ok = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((x) => (x * mins) % 60 === 0);
        return ok.length ? r.pick(ok) : 0;
      };
      const s1 = fit(m[0]), s2 = fit(m[1]);
      if (!s1 || !s2) return null;
      const d: [number, number] = [(s1 * m[0]) / 60, (s2 * m[1]) / 60];
      if (!d.every(Number.isInteger)) return null;
      return { mode, who, d, s: [s1, s2], m };
    }
    const s1 = sp(), s2 = sp();
    const tq = () => frac(r.int(1, 12), 4); // quarter hours
    const t1 = tq(), t2 = tq();
    const d1 = mul(t1, frac(s1));
    if (d1.d !== 1) return null;
    if (mode === "speeds") {
      const d2 = mul(t2, frac(s2));
      if (d2.d !== 1) return null;
      // Whole-number answers about two times in three; the rest exactly one decimal place (Higher, calculator).
      const avg = div(add(d1, d2), add(t1, t2));
      if (avg.d !== 1 && r.chance(0.6)) return null;
      return { mode, who, d: [d1.n, d2.n], s: [s1, s2], m: [0, 0] };
    }
    // Backwards: s = [first speed, the average]; the second part's distance from its own speed and time.
    const d2 = mul(t2, frac(s2));
    if (d2.d !== 1) return null;
    const avg = div(frac(d1.n + d2.n), add(t1, t2));
    if (avg.d !== 1) return null;
    return { mode, who, d: [d1.n, d2.n], s: [s1, avg.n], m: [0, 0] };
  },

  problems(v, level) {
    const out: string[] = [];
    const [, , lo, hi] = MOVERS[v.who];
    if (v.mode !== SPEED_MODES[level - 1]) out.push("The question type belongs to another level.");
    const [t1, t2] = times(v);
    if (t2.n <= 0) out.push("Both parts take some time.");
    const total = add(t1, t2);
    const tableTime = v.mode === "backwards" ? t2 : total;
    if (tableTime.n === tableTime.d) out.push("The ratio table divides by a time other than 1 hour.");
    if (!isShort(total, 2)) out.push("The total time is a short decimal of hours (quarters), so the ratio table divides by it.");
    if (v.mode !== "minutes" && (!isShort(t1, 2) || !isShort(t2, 2))) out.push("Each part's time is a short decimal of hours.");
    const a = asked(v);
    if (!isShort(a, 1)) out.push("The speed asked for is a whole number or one decimal place.");
    if (isShort(a, 1) && (Number(decimalText(a)) < lo || Number(decimalText(a)) > hi)) out.push("The speed asked for is believable for who is moving.");
    if (v.mode !== "minutes" && v.s[0] === v.s[1]) out.push("The two speeds differ (otherwise the average is the speed).");
    if (v.mode === "speeds" && v.d[0] === v.d[1]) out.push("The two distances differ, so halving the two speeds is visibly wrong.");
    if (v.mode === "backwards" && decimalText(a) === String(v.s[0])) out.push("The second speed differs from the first.");
    if (v.mode === "backwards" && t1.n * t2.d === t2.n * t1.d) out.push("The two parts take different times.");
    if (v.mode !== "minutes" && (t1.n * 2 < t1.d || t2.n * 2 < t2.d)) out.push("Each part takes at least half an hour, so no time is trivial.");
    if (v.s.some((x) => x < lo || x > hi)) out.push("Every speed given is realistic for who is moving.");
    if (v.mode === "minutes" && add(t1, t2).d === 1 && v.m[0] === v.m[1]) out.push("The two times differ.");
    if (v.d[0] < 1 || v.d[1] < 1 || v.d[0] + v.d[1] > 600) out.push("The distances are believable.");
    return out;
  },

  answer: (v) => `${dec(asked(v))} km/h`,

  // A second way, in whole minutes: each part's minutes, then 60 × distance ÷ minutes. Backwards: the total minutes
  // from the average, take away the first part's minutes, then the second part's speed.
  check(v) {
    const min1 = v.mode === "minutes" ? frac(v.m[0]) : div(frac(60 * v.d[0]), frac(v.s[0]));
    if (v.mode === "backwards") {
      const totalMin = div(frac(60 * (v.d[0] + v.d[1])), frac(v.s[1]));
      return `${dec(div(frac(60 * v.d[1]), sub(totalMin, min1)))} km/h`;
    }
    const min2 = v.mode === "minutes" ? frac(v.m[1]) : div(frac(60 * v.d[1]), frac(v.s[1]));
    return `${dec(div(frac(60 * (v.d[0] + v.d[1])), add(min1, min2)))} km/h`;
  },

  key: (v) => `${v.mode}|${v.d.join(",")}|${v.s.join(",")}|${v.m.join(",")}`, // the maths only, never who
  features: (v) => ({ mode: v.mode, mover: MOVERS[v.who][0], whole: asked(v).d === 1 ? "whole" : "decimal" }),

  card(v) {
    const [who, verb] = MOVERS[v.who];
    const [t1, t2] = times(v);
    const a = asked(v);
    const total = add(t1, t2);
    const D = v.d[0] + v.d[1];
    const subject = who.startsWith("A ") ? "it" : ["Jess", "Sam", "Mia"].includes(who) ? "she" : "he";
    const Subject = subject[0].toUpperCase() + subject.slice(1);
    const whose = subject === "it" ? "its" : subject === "she" ? "her" : "his";
    const table = (time: Fraction, dist: number) => unitRatio(["Hours", "km"], [[decimalText(time), String(dist)], ["1", decimalText(a)]], [`÷ ${decimalText(time)}`], true);
    if (v.mode === "speeds")
      return card([
        t(`${who} ${verb} ${v.d[0]} km at ${v.s[0]} km/h. Then ${subject} ${verb} ${v.d[1]} km at ${v.s[1]} km/h. Work out ${whose} average speed for the whole journey.`),
        working(18), table(total, D), answerLine(dec(a), " km/h", "Average speed ="),
      ]);
    if (v.mode === "minutes")
      return card([
        t(`${who} ${verb} ${v.d[0]} km in ${minutesText(v.m[0])}. Then ${subject} ${verb} ${v.d[1]} km in ${minutesText(v.m[1])}. Work out ${whose} average speed in km/h for the whole journey.`),
        working(16), table(total, D), answerLine(dec(a), " km/h", "Average speed ="),
      ]);
    return card([
      t(`${who} ${verb} ${v.d[0]} km at ${v.s[0]} km/h. Then ${subject} ${verb} another ${v.d[1]} km. ${Subject === "It" ? "Its" : `${whose[0].toUpperCase()}${whose.slice(1)}`} average speed for the whole journey is ${v.s[1]} km/h. Work out ${whose} speed for the second ${v.d[1]} km.`),
      working(20), table(t2, v.d[1]), answerLine(dec(a), " km/h", "Speed ="),
    ]);
  },
});
