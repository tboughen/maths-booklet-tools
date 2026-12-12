/**
 * Question family: map and plan scales (GM8.05). Text questions with one answer line, worked out exactly.
 *
 * Levels:
 * 1. "1 cm represents 5 m" (a plan) or "1 cm represents 4 km" (a map): a given length to a real length.
 * 2. Measure the map: two places drawn at true size; pupils measure them with a ruler, then use the scale. About half
 *    of the GM8.05 exam parts measure a map or scale drawing (bank question tags, 9 Dec 2026).
 * 3. A ratio scale such as 1 : 25 000: a map length to a real length in m or km.
 * 4. A ratio scale, backwards: a real length to its length on the map in cm.
 */
import type { QuestionFamily } from "../engine/family";
import { div, frac, mul, type Fraction } from "../engine/fraction";
import { answerLine, card, diagram, num, text, working } from "./gm8-helpers";

export type MapScaleValues = {
  /** How many cm of real length 1 cm on the map stands for (5 m = 500). */
  per: number;
  /** The length on the map, in cm. */
  mapCm: number;
  /** The unit of the real length. */
  unit: "m" | "km";
  /** What is being measured. */
  what: number;
  /** "plan" (level 1), "measure" (level 2), "ratio" (level 3) or "back" (level 4, real to map). */
  mode: "plan" | "measure" | "ratio" | "back";
  /** Level 4: the scale is written "1 cm represents …" instead of as a ratio. */
  stated?: boolean;
  /** Level 2: the direction from A to B, degrees anticlockwise from across the page. */
  turn?: number;
};
const MODES = ["plan", "measure", "ratio", "back"] as const;

const LEVELS = [
  { level: 1, name: "1 cm represents …", adds: "The scale says what 1 cm stands for; multiply the length given." },
  { level: 2, name: "Measure the map", adds: "Pupils measure the distance on the map with a ruler first, then use the scale." },
  { level: 3, name: "Ratio scales", adds: "A ratio scale 1 : n, so pupils change cm to m or km themselves." },
  { level: 4, name: "Real to map", adds: "Backwards: a real length to its map length in cm, by dividing; the scale is a ratio or \"1 cm represents\"." },
] as const;

const PLAN_PER_M = [2, 4, 5, 10, 20, 25, 50] as const; // 1 cm represents n m (plans)
const MAP_PER_KM = [2, 4, 5, 10, 20, 25] as const; // 1 cm represents n km (maps)
const RATIO = [100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 25_000, 50_000, 100_000] as const;
// Things measured, on plans (level 1) and maps (levels 2 and 3).
// Things on plans, each with the longest it can believably be in real life (m).
const PLAN = [["A plan of a park", "the pond", 120], ["A plan of a school", "the hall", 40], ["A plan of a garden", "the lawn", 60], ["A plan of a farm", "the fence", 600]] as const;
const MAP_BIG = ["two towns", "two villages", "two lighthouses", "two stations"] as const; // 1 : 10 000 and smaller scales
const MAP_SMALL = ["two trees", "two lamp posts", "two benches", "two bus stops"] as const; // big-scale maps of a park or street

// Level 2's places and their letters (never A and B together with another meaning on the page).
const PLACES = [["town", ["A", "B"]], ["village", ["P", "Q"]], ["harbour", ["H", "K"]], ["campsite", ["C", "D"]]] as const;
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
  // v2 9 Dec: values a seed makes changed (N43 lengths, level 4 scales). v3 12 Dec (GM8 gaps): level 2's map is the
  // Map tool's (an island round the two places, bold place crosses, the scale and "accurately drawn" printed under the
  // map, as Edexcel's maps), not a bare construction box.
  version: 3,
  objective: "GM8.05",
  title: "Use map and plan scales",
  levels: LEVELS,

  draw(r, level) {
    const what = r.int(0, 3);
    if (level <= 2) {
      const km = level === 2 || r.chance(0.5);
      const per = km ? 100_000 * r.pick(MAP_PER_KM) : 100 * r.pick(PLAN_PER_M);
      if (level === 2) return { per, mapCm: r.pick([3, 4, 5, 6, 7, 8, 3.5, 4.5, 5.5, 6.5]), unit: "km", what, mode: "measure", turn: 5 * r.int(-12, 12) };
      return { per, mapCm: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 2.5, 3.5, 4.5]), unit: km ? "km" : "m", what, mode: "plan" };
    }
    const per = r.pick(RATIO);
    const unit = per >= 10_000 ? "km" : "m";
    if (level === 4 && r.chance(0.5)) {
      const km = r.chance(0.5);
      const per1 = km ? 100_000 * r.pick(MAP_PER_KM) : 100 * r.pick(PLAN_PER_M);
      return { per: per1, mapCm: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 2.5, 3.5, 4.5]), unit: km ? "km" : "m", what, mode: "back", stated: true };
    }
    return { per, mapCm: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 1.5, 2.5, 3.5, 4.5]), unit, what, mode: level === 3 ? "ratio" : "back" };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== MODES[level - 1]) out.push("The question type belongs to another level.");
    const x = real(v);
    if (level <= 2 && !nice(x, 1)) out.push("The real length is a whole number or one decimal place.");
    if (level === 2 && (v.turn === undefined || Math.abs(v.turn) > 60)) out.push("The line from A to B leans at most 60°.");
    if (level === 2 && (measureMap(v).widthCm > 8.6 || measureMap(v).heightCm > 7.5)) out.push("The map is at most 8.6 cm wide and 7.5 cm tall, so it fits a two-column card at true size.");
    if (level === 3 && !nice(x, v.unit === "m" ? 0 : 1)) out.push("The real length is whole metres, or km to one decimal place.");
    if (level === 4) {
      if (!nice(x, v.unit === "m" ? 0 : 2)) out.push("The real length given is whole metres, or km to at most two decimal places.");
      if (!nice(v.mapCm, 1)) out.push("The map length is whole cm or half cm.");
    }
    if (x < 1 || x > (v.unit === "km" ? 60 : 2000)) out.push("The real length is believable (1 to 2000 m, or up to 60 km).");
    if (v.mode === "plan" && v.unit === "m" && (x > PLAN[v.what][2] || x < 4)) out.push(`${PLAN[v.what][1]} is between 4 m and ${PLAN[v.what][2]} m long in real life.`);
    if (level >= 3 && v.per < 1000 && v.mapCm % 1) out.push("Big-scale plans use whole cm.");
    return out;
  },

  // The real length (levels 1 to 3) or the map length (level 4), with its unit.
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

  key: (v) => `${v.mode}|${v.per}|${v.mapCm}|${v.unit}|${v.turn ?? ""}|${v.stated ? "s" : ""}`,
  features: (v) => ({ per: v.per, unit: v.unit, half: v.mapCm % 1 ? "half" : "whole", scale: v.stated ? "stated" : "ratio" }),

  card(v) {
    const mode = v.mode;
    if (mode === "plan" && v.unit === "km") {
      return card([
        text(`A map uses 1 cm to represent ${num(v.per / 100_000)} km.`),
        text(`On the map, ${MAP_BIG[v.what]} are ${num(v.mapCm)} cm apart. How far apart are they in real life?`),
        working(12),
        answerLine(num(real(v)), " km"),
      ]);
    }
    if (mode === "measure") {
      // A and B at true size on an island, the line between them left for the pupil to measure (no line drawn, as on
      // the papers); the scale under the map.
      const [p, q] = PLACES[v.what];
      return card([
        text(`The map shows two ${p}s, *${q[0]}* and *${q[1]}*, on an island.`),
        text(`Work out the real distance from *${q[0]}* to *${q[1]}*.`),
        diagram("map", measureMap(v)),
        working(10),
        answerLine(num(real(v)), " km"),
      ]);
    }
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
    const scaleText = v.stated ? `A map uses 1 cm to represent ${v.unit === "km" ? `${num(v.per / 100_000)} km` : `${num(v.per / 100)} m`}.` : `A map has a scale of ${ratioText(v.per)}.`;
    return card([
      text(scaleText),
      text(`In real life, ${things} are ${num(real(v))} ${v.unit} apart. How far apart are they on the map? Give your answer in centimetres.`),
      working(16),
      answerLine(num(v.mapCm), " cm"),
    ]);
  },
};

/**
 * Level 2's map: the two places at true size inside an island (the Map tool's island, its coast drawn from the values,
 * so the same question always has the same island), framed, with the scale and "Diagram accurately drawn" under it.
 */
function measureMap(v: MapScaleValues) {
  const a = ((v.turn ?? 0) * Math.PI) / 180;
  const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
  const half = v.mapCm / 2, along = half + 1.1, across = 1.7, pad = 0.6; // the coast's roughness reaches about 3 mm past its points
  // Eight coast points round an ellipse about the middle of AB, each pushed in or out a little (from the values).
  const wobble = [0.12, -0.1, 0.18, 0.02, -0.08, 0.15, -0.04, 0.1].map((w, i) => w * (((v.what + i + Math.round(v.mapCm * 2)) % 3) - 1 + 0.4));
  const coast = Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * 2 * Math.PI, k = 1 + wobble[i];
    return { x: half * u.x + k * (along * Math.cos(t) * u.x + across * Math.sin(t) * n.x), y: half * u.y + k * (along * Math.cos(t) * u.y + across * Math.sin(t) * n.y) };
  });
  const xs = coast.map((c) => c.x), ys = coast.map((c) => c.y);
  const dx = pad - Math.min(...xs), dy = pad - Math.min(...ys);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const [, q] = PLACES[v.what];
  return {
    widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2 * pad), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2 * pad), grid: "none", frame: true,
    accuracy: "accurate", crosses: "bold",
    scale: { style: "represents", value: `${num(v.per / 100_000)} km` },
    features: [{ type: "island", points: coast.map((c) => [r2(c.x + dx), r2(c.y + dy)]), seed: 1 + ((Math.round(v.mapCm * 10) * 37 + ((v.turn ?? 0) + 90) * 11 + v.what * 7) % 9999) }],
    points: [
      { id: q[0], x: r2(dx), y: r2(dy), labelAt: "auto" },
      { id: q[1], x: r2(half * 2 * u.x + dx), y: r2(half * 2 * u.y + dy), labelAt: "auto" },
    ],
  };
}
