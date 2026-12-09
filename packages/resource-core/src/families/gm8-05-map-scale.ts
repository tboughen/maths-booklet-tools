/**
 * Question family: map and plan scales (GM8.05). Text questions with one answer line, worked out exactly.
 *
 * Levels:
 * 1. "1 cm represents 5 m": a plan length to a real length.
 * 2. A ratio scale such as 1 : 25 000: a map length to a real length in m or km.
 * 3. A ratio scale, backwards: a real length to its length on the map in cm.
 */
import type { QuestionFamily } from "../engine/family";
import { div, frac, mul, type Fraction } from "../engine/fraction";
import { answerLine, card, num, text, working } from "./gm8-helpers";

export type MapScaleValues = {
  /** How many cm of real length 1 cm on the map stands for (5 m = 500). */
  per: number;
  /** The length on the map, in cm. */
  mapCm: number;
  /** The unit of the real length. */
  unit: "m" | "km";
  /** What is being measured. */
  what: number;
  /** "plan" (level 1), "ratio" (level 2) or "back" (level 3, real to map). */
  mode: "plan" | "ratio" | "back";
};

const LEVELS = [
  { level: 1, name: "1 cm represents …", adds: "The scale says what 1 cm stands for; multiply the plan length." },
  { level: 2, name: "Ratio scales", adds: "A ratio scale 1 : n, so pupils change cm to m or km themselves." },
  { level: 3, name: "Real to map", adds: "Backwards: a real length to its map length in cm, by dividing." },
] as const;

const PLAN_PER_M = [2, 4, 5, 10, 20, 25, 50] as const; // level 1: 1 cm represents n m
const RATIO = [100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 25_000, 50_000, 100_000] as const;
// Things measured, on plans (level 1) and maps (levels 2 and 3).
// Things on plans, each with the longest it can believably be in real life (m).
const PLAN = [["A plan of a park", "the pond", 120], ["A plan of a school", "the hall", 40], ["A plan of a garden", "the lawn", 60], ["A plan of a farm", "the fence", 600]] as const;
const MAP_BIG = ["two towns", "two villages", "two lighthouses", "two stations"] as const; // 1 : 10 000 and smaller scales
const MAP_SMALL = ["two trees", "two lamp posts", "two benches", "two bus stops"] as const; // big-scale maps of a park or street

const CM_PER = { m: 100, km: 100_000 } as const;
const realCm = (v: MapScaleValues) => v.mapCm * v.per;
const real = (v: MapScaleValues) => realCm(v) / CM_PER[v.unit];
const nice = (x: number, dp: number) => Math.abs(x * 10 ** dp - Math.round(x * 10 ** dp)) < 1e-9;
/** An exact fraction as the booklet writes a decimal (2.5), or "not exact". */
function decimal(f: Fraction): string {
  for (const dp of [0, 1, 2, 3]) { const x = (f.n * 10 ** dp) / f.d; if (Number.isInteger(x)) return num(x / 10 ** dp); }
  return "not exact";
}
const ratioText = (per: number) => `1${"\u00a0"}:${"\u00a0"}${num(per)}`;

export const mapScale: QuestionFamily<MapScaleValues> = {
  id: "gm8.05-map-scale",
  version: 1,
  objective: "GM8.05",
  title: "Use map and plan scales",
  levels: LEVELS,

  draw(r, level) {
    const what = r.int(0, 3);
    if (level === 1) return { per: 100 * r.pick(PLAN_PER_M), mapCm: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 2.5, 3.5, 4.5]), unit: "m", what, mode: "plan" };
    const per = r.pick(RATIO);
    const unit = per >= 10_000 ? "km" : "m";
    return { per, mapCm: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 1.5, 2.5, 3.5, 4.5]), unit, what, mode: level === 2 ? "ratio" : "back" };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== (level === 1 ? "plan" : level === 2 ? "ratio" : "back")) out.push("The question type belongs to another level.");
    const x = real(v);
    if (level === 1 && !nice(x, 1)) out.push("The real length is a whole number or one decimal place.");
    if (level === 2 && !nice(x, v.unit === "m" ? 0 : 1)) out.push("The real length is whole metres, or km to one decimal place.");
    if (level === 3) {
      if (!nice(x, v.unit === "m" ? 0 : 2)) out.push("The real length given is whole metres, or km to at most two decimal places.");
      if (!nice(v.mapCm, 1)) out.push("The map length is whole cm or half cm.");
    }
    if (x < 1 || x > (v.unit === "km" ? 60 : 2000)) out.push("The real length is believable (1 to 2000 m, or up to 60 km).");
    if (v.mode === "plan" && (x > PLAN[v.what][2] || x < 4)) out.push(`${PLAN[v.what][1]} is between 4 m and ${PLAN[v.what][2]} m long in real life.`);
    if (level >= 2 && v.per < 1000 && v.mapCm % 1) out.push("Big-scale plans use whole cm.");
    return out;
  },

  // The real length (levels 1-2) or the map length (level 3), with its unit.
  answer: (v) => (v.mode === "back" ? `${num(v.mapCm)} cm` : `${num(real(v))} ${v.unit}`),

  // A second way, in exact fractions and with its own conversions (100 cm in a metre, 1000 m in a kilometre): the
  // real length in cm, then to metres, then to km if asked. Level 3 reads the real length as printed and goes back.
  check(v) {
    const toMetres = (cm: Fraction) => div(cm, frac(100));
    const inUnit = (cm: Fraction) => (v.unit === "m" ? toMetres(cm) : div(toMetres(cm), frac(1000)));
    const mapLength = frac(Math.round(v.mapCm * 10), 10);
    if (v.mode !== "back") return `${decimal(inUnit(mul(mapLength, frac(v.per))))} ${v.unit}`;
    const printed = frac(Math.round(real(v) * 100), 100);
    const realCmBack = mul(v.unit === "m" ? printed : mul(printed, frac(1000)), frac(100));
    return `${decimal(div(realCmBack, frac(v.per)))} cm`;
  },

  key: (v) => `${v.mode}|${v.per}|${v.mapCm}|${v.unit}`,
  features: (v) => ({ per: v.per, unit: v.unit, half: v.mapCm % 1 ? "half" : "whole" }),

  card(v) {
    const mode = v.mode;
    if (mode === "plan") {
      const [plan, thing] = PLAN[v.what];
      return card([
        text(`${plan} uses 1 cm to represent ${num(v.per / 100)} m.`),
        text(`On the plan, ${thing} is ${num(v.mapCm)} cm long. How long is ${thing} in real life?`),
        working(12),
        answerLine(num(real(v)), " m"),
      ]);
    }
    const things = (v.per >= 10_000 ? MAP_BIG : MAP_SMALL)[v.what];
    if (mode === "ratio")
      return card([
        text(`A map has a scale of ${ratioText(v.per)}.`),
        text(`On the map, ${things} are ${num(v.mapCm)} cm apart. How far apart are they in real life? Give your answer in ${v.unit === "m" ? "metres" : "kilometres"}.`),
        working(16),
        answerLine(num(real(v)), ` ${v.unit}`),
      ]);
    return card([
      text(`A map has a scale of ${ratioText(v.per)}.`),
      text(`In real life, ${things} are ${num(real(v))} ${v.unit} apart. How far apart are they on the map? Give your answer in centimetres.`),
      working(16),
      answerLine(num(v.mapCm), " cm"),
    ]);
  },
};
