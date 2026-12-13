/**
 * Question family: map and plan scales (GM8.05). Text questions with one answer line, worked out exactly.
 *
 * Levels:
 * 1. "1 cm represents 5 m" (a plan) or "1 cm represents 4 km" (a map): a given length to a real length.
 * 2. Measure the map: two places drawn at true size; pupils measure them with a ruler, then use the scale. About half
 *    of the GM8.05 exam parts measure a map or scale drawing (bank question tags, 9 Dec 2026).
 * 3. A ratio scale such as 1 : 25 000: a map length to a real length in m or km.
 * 4. A ratio scale, backwards: a real length to its length on the map in cm.
 * 5. Draw to scale: a real rectangle (a garden, field, room, path ...) and a scale (1 : 300, or "1 cm represents 3 m");
 *    pupils draw it on a blank centimetre grid. Edexcel 1MA1 Nov 2021 2F Q5 ("On the centimetre grid below, draw an
 *    accurate scale drawing of this rectangle. Use a scale of 1 cm to represent 5 m"). The answers copy draws the
 *    rectangle; the answer is its drawn length and width in cm.
 * 6. Mark a point: an accurate map of a straight road from A to B with its scale; a place on the road is a given real
 *    distance from A, and pupils mark it with a cross. Edexcel 1MA1 Mock Set 3 1F Q8(b) ("Cookwood is a town 22 km due
 *    South of Blickford. On the map, mark with a cross the position of Cookwood", scale 1 cm represents 5 km). The
 *    answers copy marks the point; the answer is its drawn distance from A in cm.
 */
import type { Features, QuestionFamily } from "../engine/family";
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
  /**
   * "plan" (level 1), "measure" (level 2), "ratio" (level 3), "back" (level 4, real to map), "draw" (level 5, draw a
   * rectangle to scale) or "road" (level 6, mark a point on a road).
   */
  mode: "plan" | "measure" | "ratio" | "back" | "draw" | "road";
  /** Levels 4 to 6: the scale is written "1 cm represents …" instead of as a ratio. */
  stated?: boolean;
  /** Levels 2 and 6: the direction from A to B, degrees anticlockwise from across the page. */
  turn?: number;
  /** Level 5: the drawn width of the rectangle in cm (mapCm is its drawn length). */
  wideCm?: number;
  /** Level 6: the drawn distance from A along the road to the place, in cm (mapCm is the drawn road AB). */
  alongCm?: number;
};
const MODES = ["plan", "measure", "ratio", "back", "draw", "road"] as const;

const LEVELS = [
  { level: 1, name: "1 cm represents …", adds: "The scale says what 1 cm stands for; multiply the length given." },
  { level: 2, name: "Measure the map", adds: "Pupils measure the distance on the map with a ruler first, then use the scale." },
  { level: 3, name: "Ratio scales", adds: "A ratio scale 1 : n, so pupils change cm to m or km themselves." },
  { level: 4, name: "Real to map", adds: "Backwards: a real length to its map length in cm, by dividing; the scale is a ratio or \"1 cm represents\"." },
  { level: 5, name: "Draw to scale", adds: "Two real lengths to cm, then pupils draw the rectangle accurately on a centimetre grid." },
  { level: 6, name: "Mark a point", adds: "A real distance to cm, then pupils measure it along a road on an accurate map and mark the place with a cross." },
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

// Level 5's rectangles: the thing, the shortest and longest believable real length and width (m), and the scales that
// suit it (ratio 1 : n, and "1 cm represents k m").
const RECTS = [
  { thing: "garden", length: [6, 40], width: [4, 25], ratio: [100, 200, 250, 300, 400, 500], stated: [2, 3, 4, 5] },
  { thing: "field", length: [30, 300], width: [20, 200], ratio: [500, 1000, 2000, 2500], stated: [10, 20, 25, 50] },
  { thing: "room", length: [3, 10], width: [2.5, 8], ratio: [50, 100, 200], stated: [1, 2] },
  { thing: "path", length: [3, 20], width: [1, 3], ratio: [50, 100], stated: [0.5, 1] },
  { thing: "playground", length: [10, 60], width: [8, 40], ratio: [200, 250, 300, 400, 500, 1000], stated: [2, 4, 5, 10] },
  { thing: "car park", length: [20, 100], width: [15, 60], ratio: [500, 1000, 2000], stated: [5, 10, 20] },
] as const;
/** Level 5's blank centimetre grid, the same for every question so its size gives nothing away. */
const GRID = { w: 8, h: 6 } as const;
const halves = (from: number, to: number) => Array.from({ length: Math.round((to - from) * 2) + 1 }, (_, i) => from + i / 2);

// Level 6's places on the road, each with the letter pupils label it.
const ROAD_PLACES = [["café", "C"], ["petrol station", "P"], ["bus stop", "S"], ["farm shop", "F"]] as const;
const ROAD_RATIO = [10_000, 20_000, 25_000, 50_000, 100_000, 200_000] as const; // up to 1 : 25 000 the distance is in m
const ROAD_KM = [1, 2, 3, 4, 5] as const; // 1 cm represents k km (no 10 or 20: roads of 100 km are not believable, sign-off review)
const ROAD_PAD = 1; // room round A and B for their crosses and letters (cm)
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
  // map, as Edexcel's maps), not a bare construction box. v4 13 Dec (GM8.05 hand cards): levels 5 (draw a rectangle
  // to scale on a centimetre grid) and 6 (mark a point a real distance along a road) added; levels 1 to 4 unchanged.
  version: 4,
  objective: "GM8.05",
  title: "Use map and plan scales",
  levels: LEVELS,

  draw(r, level) {
    const what = r.int(0, 3);
    if (level === 5) {
      const thing = r.int(0, RECTS.length - 1), rect = RECTS[thing];
      const stated = r.chance(0.4);
      const per = stated ? Math.round(100 * r.pick(rect.stated)) : r.pick(rect.ratio);
      const mapCm = r.pick(halves(2.5, 6.5)), wideCm = r.pick(halves(2, Math.min(4.5, mapCm - 0.5)));
      return { per, mapCm, wideCm, unit: "m", what: thing, mode: "draw", stated };
    }
    if (level === 6) {
      const stated = r.chance(0.5);
      const per = stated ? 100_000 * r.pick(ROAD_KM) : r.pick(ROAD_RATIO);
      const mapCm = r.pick(halves(5, 7.5)), alongCm = r.pick(halves(2, mapCm - 1));
      return { per, mapCm, alongCm, unit: per <= 25_000 ? "m" : "km", what, mode: "road", stated, turn: 5 * r.int(-7, 7) };
    }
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
    if (level === 5) return [...out, ...drawProblems(v)];
    if (level === 6) return [...out, ...roadProblems(v)];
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
    if (level >= 3 && level <= 4 && v.per < 1000 && v.mapCm % 1) out.push("Big-scale plans use whole cm.");
    return out;
  },

  // The real length (levels 1 to 3) or the map length (level 4), with its unit.
  // Level 5: the rectangle's drawn length and width. Level 6: the place's drawn distance from A.
  answer: (v) =>
    v.mode === "draw" ? `${num(v.mapCm)} cm by ${num(v.wideCm ?? 0)} cm` : v.mode === "road" ? `${num(v.alongCm ?? 0)} cm from A` : v.mode === "back" ? `${num(v.mapCm)} cm` : `${num(real(v))} ${v.unit}`,

  // A second way, in exact fractions and with its own conversions (100 cm in a metre, 1000 m in a kilometre): the
  // real length in cm, then to metres, then to km if asked. Level 3 reads the real length as printed and goes back.
  // Levels 5 and 6: the real lengths as printed, changed to cm and divided by the scale in exact fractions, must match
  // the answers copy's own drawing measured from its coordinates (the rectangle's sides, A to the marked place).
  check(v) {
    if (v.mode === "draw") return drawCheck(v);
    if (v.mode === "road") return roadCheck(v);
    const toMetres = (cm: Fraction) => div(cm, frac(100));
    const inUnit = (cm: Fraction) => (v.unit === "m" ? toMetres(cm) : div(toMetres(cm), frac(1000)));
    const mapLength = frac(Math.round(v.mapCm * 10), 10);
    if (v.mode !== "back") return `${decimal(inUnit(mul(mapLength, frac(v.per))))} ${v.unit}`;
    const printed = frac(Math.round(real(v) * 100), 100);
    const realCmBack = mul(v.unit === "m" ? printed : mul(printed, frac(1000)), frac(100));
    return `${decimal(div(realCmBack, frac(v.per)))} cm`;
  },

  key: (v) => `${v.mode}|${v.per}|${v.mapCm}|${v.unit}|${v.turn ?? ""}|${v.stated ? "s" : ""}${v.wideCm !== undefined ? `|${v.wideCm}|${v.what}` : ""}${v.alongCm !== undefined ? `|${v.alongCm}` : ""}`,
  features: (v): Features =>
    v.mode === "draw"
      ? { per: v.per, thing: v.what, half: v.mapCm % 1 || (v.wideCm ?? 0) % 1 ? "half" : "whole", scale: v.stated ? "stated" : "ratio" }
      : v.mode === "road"
        ? { per: v.per, unit: v.unit, half: (v.alongCm ?? 0) % 1 ? "half" : "whole", scale: v.stated ? "stated" : "ratio", place: v.what }
        : { per: v.per, unit: v.unit, half: v.mapCm % 1 ? "half" : "whole", scale: v.stated ? "stated" : "ratio" },

  checkTemplate: (template) => void mapForm(template),
  card(v, template) {
    const mode = v.mode;
    if (mode === "draw") return drawCard(v);
    if (mode === "road") return roadCard(v);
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
      // the papers); the scale under the map. The "short" map form is a flatter island, refused when still too tall.
      const [p, q] = PLACES[v.what];
      const short = mapForm(template) === "short";
      const map = measureMap(v, short);
      if (short && map.heightCm > SHORT_MAP_CM) throw new Error(`a short map is at most ${SHORT_MAP_CM} cm tall`);
      return card([
        text(`The map shows two ${p}s, *${q[0]}* and *${q[1]}*, on an island.`),
        text(`Work out the real distance from *${q[0]}* to *${q[1]}*.`),
        diagram("map", map),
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

/** The tallest "short" level 2 map (cm), so three measure-the-map cards and their working fit two booklet sides. */
export const SHORT_MAP_CM = 3;
/**
 * The template's `map` option: "short" (level 2 only: a flatter island, at most SHORT_MAP_CM tall, for a booklet with
 * several maps) or the family's own map. The values a seed makes never change with it, so it needs no new version.
 */
function mapForm(template?: unknown): "short" | "own" {
  const map = (template as { map?: unknown } | undefined)?.map;
  if (map === undefined) return "own";
  if (map !== "short") throw new Error(`map is "short" or left out, not ${JSON.stringify(map)}.`);
  return map;
}

/**
 * Level 2's map: the two places at true size inside an island (the Map tool's island, its coast drawn from the values,
 * so the same question always has the same island), framed, with the scale and "Diagram accurately drawn" under it.
 */
function measureMap(v: MapScaleValues, short = false) {
  const a = ((v.turn ?? 0) * Math.PI) / 180;
  const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
  // The coast's roughness reaches about 3 mm past its points. The short form hugs the line: 1 cm each side of AB
  // still leaves room for a place's name above or below its cross.
  const half = v.mapCm / 2, along = half + 1.1, across = short ? 1 : 1.7, pad = short ? 0.4 : 0.6;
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

/* ---------- Level 5: draw a rectangle to scale ---------- */

const metres = (cm: number) => cm / 100;
/** The scale as the question prints it: "a scale of 1 : 300" or "a scale of 1 cm to represent 3 m". */
const drawScale = (v: MapScaleValues) => (v.stated ? `1 cm to represent ${num(metres(v.per))} m` : ratioText(v.per));
const realLength = (v: MapScaleValues) => (v.mapCm * v.per) / 100;
const realWidth = (v: MapScaleValues) => ((v.wideCm ?? 0) * v.per) / 100;

function drawProblems(v: MapScaleValues): string[] {
  const out: string[] = [];
  const rect = RECTS[v.what];
  if (!rect) return ["The rectangle is one of the level's things."];
  const w = v.wideCm ?? 0;
  if (!nice(v.mapCm, 1) || !nice(w, 1) || v.mapCm * 2 % 1 || w * 2 % 1) out.push("The drawn lengths are whole or half cm.");
  if (w < 2 || v.mapCm < 2) out.push("Both drawn lengths are at least 2 cm.");
  if (w >= v.mapCm) out.push("The rectangle is longer than it is wide.");
  if (v.mapCm > GRID.w - 1.5 || w > GRID.h - 1.5) out.push(`The rectangle fits the ${GRID.w} cm by ${GRID.h} cm grid with room round it.`);
  const L = realLength(v), W = realWidth(v);
  if (!nice(L, 1) || !nice(W, 1)) out.push("The real lengths are whole metres or one decimal place.");
  if (L < rect.length[0] || L > rect.length[1]) out.push(`A ${rect.thing} is ${rect.length[0]} m to ${rect.length[1]} m long.`);
  if (W < rect.width[0] || W > rect.width[1]) out.push(`A ${rect.thing} is ${rect.width[0]} m to ${rect.width[1]} m wide.`);
  const scales: readonly number[] = v.stated ? rect.stated.map((k) => Math.round(k * 100)) : rect.ratio;
  if (!scales.includes(v.per)) out.push(`The scale suits a ${rect.thing}.`);
  return out;
}

/** The answers copy's rectangle: its corners on grid lines (a whole cm in from the grid's corner), length across. */
function rectCorners(v: MapScaleValues) {
  const x0 = Math.round((GRID.w - v.mapCm) / 2), y0 = Math.round((GRID.h - (v.wideCm ?? 0)) / 2);
  const x1 = x0 + v.mapCm, y1 = y0 + (v.wideCm ?? 0);
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
}

function drawCheck(v: MapScaleValues): string {
  // Each printed real length (m), to cm (× 100), divided by the scale's cm, exactly.
  const drawn = (m: number) => div(mul(frac(Math.round(m * 10), 10), frac(100)), frac(v.per));
  const [a, b, c] = rectCorners(v);
  const across = Math.hypot(b.x - a.x, b.y - a.y), down = Math.hypot(c.x - b.x, c.y - b.y);
  const length = decimal(drawn(realLength(v))), width = decimal(drawn(realWidth(v)));
  if (length !== num(across) || width !== num(down)) return `the drawing (${num(across)} by ${num(down)}) is not ${length} by ${width}`;
  return `${length} cm by ${width} cm`;
}

function drawCard(v: MapScaleValues) {
  const { thing } = RECTS[v.what];
  const each = (m: number) => (v.stated ? `${num(m)} ÷ ${num(metres(v.per))}` : `${num(m * 100)} ÷ ${num(v.per)}`);
  const L = realLength(v), W = realWidth(v);
  const corners = rectCorners(v).map((p, i) => ({ id: `r${i}`, ...p, label: "", mark: "none", answer: true }));
  return card([
    text(`A ${thing} is a rectangle ${num(L)}${"\u00a0"}m long and ${num(W)}${"\u00a0"}m wide.`),
    text(`On the centimetre grid, draw an accurate scale drawing of the ${thing}. Use a scale of ${drawScale(v)}.`),
    { ...working(14), answer: `${each(L)} = ${num(v.mapCm)} cm\n${each(W)} = ${num(v.wideCm ?? 0)} cm` } as ReturnType<typeof working>,
    diagram("construction", {
      widthCm: GRID.w, heightCm: GRID.h, grid: "cm", border: true,
      points: corners,
      objects: [{ type: "polygon", points: corners.map((p) => p.id), answer: true }],
    }),
  ]);
}

/* ---------- Level 6: mark a point on a road ---------- */

/** The scale as printed under the map. */
const roadScale = (v: MapScaleValues) => (v.stated ? `1 cm represents ${num(v.per / 100_000)} km` : ratioText(v.per));
/** The real distance from A to the place, in the question's unit. */
const roadReal = (v: MapScaleValues) => ((v.alongCm ?? 0) * v.per) / CM_PER[v.unit];

function roadProblems(v: MapScaleValues): string[] {
  const out: string[] = [];
  const along = v.alongCm ?? 0;
  if (!ROAD_PLACES[v.what]) out.push("The place is one of the level's places.");
  if (along * 2 % 1) out.push("The distance to draw is whole or half cm.");
  if (along < 2) out.push("The distance to draw is at least 2 cm.");
  if (along > v.mapCm - 1) out.push("The place is at least 1 cm from B, so it is not at the end of the road.");
  if (v.turn === undefined || Math.abs(v.turn) > 35) out.push("The road leans at most 35°.");
  if (v.unit !== (v.per <= 25_000 ? "m" : "km")) out.push("Distances on big-scale maps are in m, on smaller-scale maps in km.");
  const x = roadReal(v);
  if (!nice(x, v.unit === "m" ? 0 : 2)) out.push("The real distance is whole metres, or km to at most two decimal places.");
  const map = roadMap(v);
  if (map.widthCm > 8.6 || map.heightCm > 7.5) out.push("The map is at most 8.6 cm wide and 7.5 cm tall, so it fits a two-column card at true size.");
  return out;
}

/** A, B and the place, at true size: A ROAD_PAD in from the box's corner, B mapCm along the road at the road's turn. */
function roadMap(v: MapScaleValues) {
  const a = ((v.turn ?? 0) * Math.PI) / 180;
  const u = { x: Math.cos(a), y: -Math.sin(a) }; // the page's y runs down, so a positive turn rises to the right
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const dx = ROAD_PAD - Math.min(0, v.mapCm * u.x), dy = ROAD_PAD - Math.min(0, v.mapCm * u.y);
  const at = (d: number) => ({ x: r3(dx + d * u.x), y: r3(dy + d * u.y) });
  const A = at(0), B = at(v.mapCm), C = at(v.alongCm ?? 0);
  return {
    widthCm: r3(Math.abs(v.mapCm * u.x) + 2 * ROAD_PAD), heightCm: Math.max(2.4, r3(Math.abs(v.mapCm * u.y) + 2 * ROAD_PAD)), A, B, C,
  };
}

function roadCheck(v: MapScaleValues): string {
  // The printed real distance, back to cm (× 1000 m in a km, × 100 cm in a m), divided by the scale's cm, exactly.
  const printed = frac(Math.round(roadReal(v) * 100), 100);
  const realCmBack = mul(v.unit === "km" ? mul(printed, frac(1000)) : printed, frac(100));
  const cm = decimal(div(realCmBack, frac(v.per)));
  // The answers copy's cross, measured from A on the drawing.
  const { A, C } = roadMap(v);
  const measured = Math.round(Math.hypot(C.x - A.x, C.y - A.y) * 100) / 100;
  if (cm !== num(measured)) return `the cross is ${num(measured)} cm from A, not ${cm} cm`;
  return `${cm} cm from A`;
}

function roadCard(v: MapScaleValues) {
  const [place, letter] = ROAD_PLACES[v.what];
  const map = roadMap(v);
  const x = roadReal(v);
  const work = v.stated ? `${num(x)} ÷ ${num(v.per / 100_000)} = ${num(v.alongCm ?? 0)} cm` : `${num(x)} ${v.unit} = ${num(x * CM_PER[v.unit])} cm\n${num(x * CM_PER[v.unit])} ÷ ${num(v.per)} = ${num(v.alongCm ?? 0)} cm`;
  return card([
    text("The map shows a straight road from *A* to *B*. It is drawn accurately."),
    diagram("construction", {
      widthCm: map.widthCm, heightCm: map.heightCm, grid: "none", border: true, caption: `Scale: ${roadScale(v)}`,
      points: [
        { id: "A", ...map.A, labelAt: "auto", mark: "cross" },
        { id: "B", ...map.B, labelAt: "auto", mark: "cross" },
        { id: letter, ...map.C, labelAt: "auto", mark: "cross", answer: true },
      ],
      objects: [{ type: "segment", from: "A", to: "B" }],
    }),
    text(`A ${place} is on the road, ${num(x)}${"\u00a0"}${v.unit} from *A*.`),
    text(`Mark the ${place} with a cross (×). Label it *${letter}*.`),
    { ...working(v.stated ? 10 : 18), answer: `${work} from A` } as ReturnType<typeof working>,
  ]);
}
