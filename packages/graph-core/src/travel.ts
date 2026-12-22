/**
 * Distance–time and speed–time graphs from a journey typed as stages (Tim, 7 Dec 2026: "add it
 * as a mode to make it easier"). The teacher gives each stage's time taken and the distance from
 * the start, or the speed, at its end; this sets Edexcel-style axes (titles, 2 mm grid, origin O,
 * a scale that fits) and draws one segment per stage. Nothing is calculated for pupils: a stage
 * left for pupils is an answer-only segment, drawn only on the answers copy.
 */
import { cleanNumber, cloneDefaultDocument, makeId } from "./diagram";
import type { AxisConfig, DiagramDocumentV1, GraphObject, PolygonObject, StraightObject } from "./types";

export type TravelKind = "distance" | "speed";
/** How time is measured. "clock" numbers the axis with times of day (09 00) and takes
 * stage times in minutes. */
export type TravelTime = "seconds" | "minutes" | "hours" | "clock";

export interface TravelStage {
  /** Time taken by the stage, in the time unit (minutes for clock times). */
  duration: number;
  /** Distance from the start, or speed, at the end of the stage. */
  value: number;
  /** Left for pupils to draw: drawn only on the answers copy. */
  pupilDraws?: boolean;
  /** Distance–time: a gradient triangle with blank run and rise, for working out the speed.
   * Speed–time: the area under the stage shaded, for working out the distance. */
  working?: boolean;
}

export interface TravelGraphSpec {
  kind: TravelKind;
  time: TravelTime;
  /** Clock times only: the start time, in minutes after midnight. */
  startTime?: number;
  /** km, m, miles; m/s, km/h, mph. */
  unit: string;
  /** Distance–time: "home" prints "Distance from home (km)". Blank prints "Distance (km)". */
  place?: string;
  /** Speed–time: the axis word, Speed or Velocity. */
  quantity?: "Speed" | "Velocity";
  /** Distance from the start, or speed, when the journey begins. */
  startValue: number;
  stages: TravelStage[];
}

export const TRAVEL_MAX_STAGES = 10;
/** Room on an A4 page, inside the editor's limits (18 by 26 squares). */
const MAX_X_SQUARES = 16;
const MAX_Y_SQUARES = 10;
const DAY = 24 * 60;

const TIME_STEPS: Record<TravelTime, number[]> = {
  seconds: [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600],
  minutes: [1, 2, 5, 10, 15, 20, 30, 60, 120],
  hours: [0.25, 0.5, 1, 2, 5, 10],
  clock: [5, 10, 15, 20, 30, 60, 120],
};

function valueSteps(): number[] {
  const steps: number[] = [];
  for (let power = -2; power <= 5; power++)
    for (const m of [1, 2, 2.5, 5]) steps.push(cleanNumber(m * 10 ** power));
  return steps;
}

/** The smallest scale from `steps` that fits `total` in at most `max` squares. */
function fitScale(total: number, steps: number[], max: number, length = Infinity): { unitsPerSquare: number; squares: number } | null {
  for (const unitsPerSquare of steps) {
    const squares = Math.max(2, Math.ceil(cleanNumber(total / unitsPerSquare) - 1e-9));
    if (squares <= max && squares * unitsPerSquare < length) return { unitsPerSquare, squares };
  }
  return null;
}

/** Clock axes number every half hour or hour where they can, so 09 30 never crowds 09 40. */
function clockLabelEvery(unitsPerSquare: number): number {
  for (let k = 1; k <= 6; k++) {
    const step = k * unitsPerSquare;
    if (step % 30 === 0 && (k > 1 || unitsPerSquare >= 60)) return k;
  }
  return 2;
}

export const TIME_TITLE: Record<TravelTime, string> = {
  seconds: "Time (seconds)",
  minutes: "Time (minutes)",
  hours: "Time (hours)",
  clock: "Time",
};

export function travelValueTitle(spec: Pick<TravelGraphSpec, "kind" | "unit" | "place" | "quantity">): string {
  const unit = spec.unit.trim();
  const bracket = unit ? ` (${unit})` : "";
  if (spec.kind === "speed") return `${spec.quantity ?? "Speed"}${bracket}`;
  const place = spec.place?.trim();
  return `Distance${place ? ` from ${place}` : ""}${bracket}`;
}

/** Where a clock axis starts: the half hour at or before the start time, so its numbers fall on
 * half hours and hours. Other axes start at 0. */
function timeOrigin(spec: TravelGraphSpec): number {
  return spec.time === "clock" ? Math.floor(spec.startTime! / 30) * 30 : 0;
}

function scales(spec: TravelGraphSpec) {
  const origin = timeOrigin(spec);
  const journeyStart = spec.time === "clock" ? spec.startTime! : 0;
  const total = journeyStart - origin + spec.stages.reduce((sum, s) => sum + s.duration, 0);
  const top = Math.max(spec.startValue, ...spec.stages.map((s) => s.value));
  return {
    origin,
    total,
    top,
    // A clock axis stops before midnight, which would print 00 00.
    x: fitScale(total, TIME_STEPS[spec.time], MAX_X_SQUARES, spec.time === "clock" ? DAY - origin : Infinity),
    anyX: fitScale(total, TIME_STEPS[spec.time], MAX_X_SQUARES),
    y: fitScale(top, valueSteps(), MAX_Y_SQUARES),
  };
}

/**
 * The time axis ends on a numbered line (ALG-18), and one numbered step past a journey that ends at the very end
 * of the axis, so the last line never runs into the arrowhead. Stays within the squares allowed (and before
 * midnight on a clock axis).
 */
function timeSquares(scale: { unitsPerSquare: number; squares: number }, every: number, total: number, length: number): number {
  const fits = (squares: number) => squares <= MAX_X_SQUARES && squares * scale.unitsPerSquare < length;
  let squares = Math.ceil(scale.squares / every) * every;
  if (!fits(squares)) return scale.squares;
  if (cleanNumber(squares * scale.unitsPerSquare) <= cleanNumber(total) && fits(squares + every)) squares += every;
  return squares;
}

/** Specific reasons the journey cannot be drawn yet; empty when it can. */
export function travelGraphProblems(spec: TravelGraphSpec): string[] {
  const problems: string[] = [];
  const word = spec.kind === "speed" ? "speed" : "distance";
  if (!spec.stages.length) problems.push("Add at least one stage.");
  if (spec.stages.length > TRAVEL_MAX_STAGES) problems.push(`Use at most ${TRAVEL_MAX_STAGES} stages.`);
  if (spec.time === "clock" && (spec.startTime === undefined || !Number.isFinite(spec.startTime)))
    problems.push("Type the start time, such as 09 00.");
  if (!Number.isFinite(spec.startValue)) problems.push(`Type the starting ${word} as a number, such as 0.`);
  else if (spec.startValue < 0) problems.push(`The starting ${word} must be 0 or more.`);
  spec.stages.forEach((stage, i) => {
    if (!Number.isFinite(stage.duration)) problems.push(`Stage ${i + 1}: type the time taken as a number, such as 30.`);
    else if (stage.duration <= 0) problems.push(`Stage ${i + 1}: the time taken must be more than 0.`);
    if (!Number.isFinite(stage.value)) problems.push(`Stage ${i + 1}: type the ${word} at the end as a number, such as 12.`);
    else if (stage.value < 0) problems.push(`Stage ${i + 1}: the ${word} must be 0 or more.`);
  });
  if (problems.length) return problems;
  const fit = scales(spec);
  if (fit.top <= 0) problems.push(`At least one ${word} must be more than 0.`);
  else if (!fit.y) problems.push(`The ${word}s are too large for one graph: the largest is ${cleanNumber(fit.top)}. Use larger units.`);
  if (spec.time === "clock" && fit.origin + fit.total > DAY) problems.push("The journey runs past midnight.");
  else if (!fit.anyX)
    problems.push(`The journey is too long for one graph: the stages add up to ${cleanNumber(fit.total)} ${spec.time === "clock" ? "minutes" : spec.time}.`);
  else if (!fit.x) problems.push("The time axis would reach midnight. Start the journey earlier or shorten it.");
  return problems;
}

/**
 * The graph for a journey: axes, grid and one segment per stage (shaded areas under speed–time
 * stages first, so the line prints over them). Throws when travelGraphProblems finds any.
 */
export function buildTravelGraph(spec: TravelGraphSpec): DiagramDocumentV1 {
  const problems = travelGraphProblems(spec);
  if (problems.length) throw new Error(problems.join(" "));
  const fit = scales(spec);
  const xScale = fit.x!;
  const yScale = fit.y!;
  const clock = spec.time === "clock";
  const every = clock ? clockLabelEvery(xScale.unitsPerSquare) : xScale.squares > 12 ? 2 : 1;
  const x: AxisConfig = {
    negativeSquares: 0,
    positiveSquares: timeSquares(xScale, every, fit.total, clock ? DAY - fit.origin : Infinity),
    unitsPerSquare: xScale.unitsPerSquare,
    title: TIME_TITLE[spec.time],
    ...(clock ? { origin: fit.origin, format: "time" as const, labelEvery: every } : {}),
    ...(!clock && every === 2 ? { labelEvery: 2 } : {}),
  };
  const y: AxisConfig = {
    negativeSquares: 0,
    positiveSquares: yScale.squares,
    unitsPerSquare: yScale.unitsPerSquare,
    title: travelValueTitle(spec),
  };
  const objects: GraphObject[] = [];
  const shading: PolygonObject[] = [];
  let t = clock ? spec.startTime! : 0;
  let v = spec.startValue;
  for (const stage of spec.stages) {
    const start = { x: cleanNumber(t), y: cleanNumber(v) };
    const end = { x: cleanNumber(t + stage.duration), y: cleanNumber(stage.value) };
    const hidden = stage.pupilDraws ? { answerOnly: true as const } : {};
    const segment: StraightObject = {
      id: makeId("straight"),
      kind: "straight",
      display: "segment",
      start,
      end,
      equationVisible: false,
      ...hidden,
    };
    if (stage.working && spec.kind === "distance" && start.y !== end.y)
      segment.gradientTriangle = { x: start.x, run: cleanNumber(end.x - start.x), labels: "blank" };
    if (stage.working && spec.kind === "speed" && (start.y > 0 || end.y > 0)) {
      const corners = [{ x: start.x, y: 0 }, start, end, { x: end.x, y: 0 }].filter(
        (p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y,
      );
      shading.push({ id: makeId("polygon"), kind: "polygon", vertices: corners, shaded: true, ...hidden });
    }
    objects.push(segment);
    t += stage.duration;
    v = stage.value;
  }
  return { ...cloneDefaultDocument(), axes: { x, y }, grid: "2mm", originLabel: "O", objects: [...shading, ...objects] };
}
