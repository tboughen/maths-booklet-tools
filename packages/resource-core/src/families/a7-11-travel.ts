/**
 * Question family a7.11-travel-graph (A7.11, Year 9 Foundation, 15 Dec 2026): read a distance-time (travel) graph of a
 * journey with a stop, as Edexcel Foundation papers ask it.
 *
 * Exam evidence: 1MA1 NOV 2022 3F Q19 (Carly cycles to her friend's house, stays, cycles home: (a) for how many minutes
 * did she stay, (b) how far from home at 08 50, (c) her speed in km/h for the first 20 minutes), JUN 2023 3F Q13
 * (Rowena stops at a cafe on her way to the beach: minutes to the cafe, distance to the cafe), NOV 2019 1F Q16 (Steve:
 * minutes at his friend's house; average speed on the journey home, 30 minutes), NOV 2024 2F Q14 (how far from the
 * friend's house to the skate park), NOV 2025 3F Q10 (how far at 10 30; at what time 60 km from home), JUN 2025 2F Q16
 * (a train's speed in miles per hour from a 30-minute stage, minutes axis "Time taken").
 *
 * Levels:
 * 1. Read the stop: how long a flat stage lasts, how far away the place is, when it was reached (clock times), or how
 *    long the first stage took.
 * 2. Read a point: how far from home at a time, or at what time a distance on one leg (a point in the middle of a stage).
 * 3. Speed, whole hours: the speed of a stage lasting 1, 2 or 3 hours.
 * 4. Speed, minutes: the speed of a stage lasting 15, 20, 30, 45 or 90 minutes (through 1 hour: the school method).
 *
 * The graph is the Graph tool's travel mode (graph-core travel.ts): its titles ("Distance from home (km)", "Time" for
 * clock times, "Time (minutes)"), the 2 mm grid, origin O and clock axes numbered every 2 cm (clock times on every 1 cm line touch); every journey
 * is one the travel mode itself can draw (travelGraphProblems is empty). Its scale is chosen to fit a booklet column
 * (4 to 6 squares across, 4 or 5 up) rather than the travel mode's whole page. Every corner sits on a 1 cm line and a
 * grid crossing; a time asked is on a 1 cm line, and every distance read is a grid crossing on the line, so readings
 * are exact. Answers are numbers with units, never words.
 *
 * Each answer is worked out two ways: answer() from the journey's times and distances (minutes, km, distance ÷ time);
 * check() by counting small squares on the graph (squares across × minutes a square, squares up × km a square, and
 * the speed as squares up ÷ squares across scaled to 60 minutes).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac, mul, type Fraction } from "../engine/fraction";
import { TIME_TITLE, travelGraphProblems, travelValueTitle, type TravelGraphSpec } from "../../../graph-core/src/travel";
import { ask as askItem, axis, card, checkGraphTemplate, clockText, gcd, graph, helpOf, line, NB, text, val, working, type Item } from "./a7-real-life-helpers";
import { unitRatio } from "./np17-compound";

const NAMES = [["Carly", "she", "her"], ["Steve", "he", "his"], ["Amy", "she", "her"], ["Raj", "he", "his"], ["Luxmi", "she", "her"], ["Tom", "he", "his"], ["Mia", "she", "her"], ["Sam", "he", "his"]] as const;
type Mode = { id: "walk" | "cycle" | "drive"; past: string; verb: string; km: [number, number]; miles?: [number, number]; yPer: number[]; yPerMiles?: number[] };
const MODES: readonly Mode[] = [
  { id: "walk", past: "walked", verb: "walk", km: [3, 6], yPer: [1, 2] },
  { id: "cycle", past: "cycled", verb: "cycle", km: [8, 24], yPer: [2, 5, 10] },
  // Driving stages at believable road speeds (about 40 to 100 km/h, 30 to 70 mph: sign-off review, 16 Dec 2026).
  { id: "drive", past: "drove", verb: "drive", km: [40, 100], miles: [30, 70], yPer: [10, 20], yPerMiles: [10, 20] },
];
/**
 * Places a visit goes to: [words after "to", words after "at", the nearest and furthest it can be in km]. "{p}" is the
 * traveller's possessive. The shops, the park and the library are short trips; the beach is a long one (sign-off
 * review, 16 Dec 2026: nobody drives 60 km to the library).
 */
const PLACES = [
  ["{p} friend’s house", "{p} friend’s house", 0, 30],
  ["the park", "the park", 0, 6],
  ["the beach", "the beach", 10, Infinity],
  ["{p} grandmother’s house", "{p} grandmother’s house", 0, Infinity],
  ["the shops", "the shops", 0, 6],
  ["the library", "the library", 0, 6],
] as const;
/** Where a journey with a cafe stop on the way goes: every one a long trip (at least 8 km). */
const DESTINATIONS = ["the beach", "a castle", "the coast", "a lake"] as const;
const DESTINATION_KM = 8;
/** The furthest point in km (a mile is 1.6 km), to match the place to the distance. */
const farKm = (far: number, miles: boolean) => (miles ? far * 1.6 : far);
/** The places (index) a journey this far can go to. */
const placesFor = (shape: "visit" | "onway", km: number) =>
  shape === "visit" ? PLACES.flatMap((p, i) => (km >= p[2] && km <= p[3] ? [i] : [])) : km >= DESTINATION_KM ? DESTINATIONS.map((_, i) => i) : [];

export type Stage = { k: number; to: number };
export type AskKind = "stay" | "far" | "first" | "arrive" | "distAt" | "timeAt" | "speed";
export type TravelValues = {
  who: number; place: number;
  mode: Mode["id"]; miles: boolean;
  shape: "visit" | "onway";
  clock: boolean; start: number;
  xPer: number; yPer: number; xSq: number; ySq: number;
  /** Each stage: its length in 1 cm squares across and the distance from home at its end. */
  stages: Stage[];
  ask: { kind: AskKind; stage: number; m?: number };
};

const LEVELS = [
  { level: 1, name: "Read the stop", adds: "Read a flat stage: how long the stop lasts, how far away the place is, or how long the first stage took." },
  { level: 2, name: "Read a point", adds: "Read a point in the middle of a stage: the distance at a time, or the time at a distance on one leg." },
  { level: 3, name: "Speed, whole hours", adds: "Work out the speed of a stage that lasts 1, 2 or 3 hours: distance ÷ hours." },
  { level: 4, name: "Speed, minutes", adds: "Work out the speed of a stage that lasts 15, 20, 30, 45 or 90 minutes: scale the distance to 1 hour." },
] as const;

const F = (n: number, d = 1) => frac(n, d);
const modeOf = (v: TravelValues) => MODES.find((m) => m.id === v.mode)!;
const unitOf = (v: TravelValues) => (v.miles ? "miles" : "km");
const speedUnit = (v: TravelValues) => (v.miles ? "miles per hour" : "km/h");
/** Minutes and distance at the start of each stage and its end. */
function corners(v: TravelValues) {
  const out: { t0: number; t1: number; d0: number; d1: number }[] = [];
  let t = 0, d = 0;
  for (const s of v.stages) {
    out.push({ t0: t, t1: t + s.k * v.xPer, d0: d, d1: s.to });
    t += s.k * v.xPer; d = s.to;
  }
  return out;
}
const total = (v: TravelValues) => v.stages.reduce((n, s) => n + s.k, 0);
const flatStage = (v: TravelValues) => v.stages.findIndex((s, i) => i > 0 && s.to === v.stages[i - 1].to);
const durations = (level: number) => (level === 3 ? [60, 120, 180] : level === 4 ? [15, 20, 30, 45, 90] : []);
/** A whole-number speed in its unit an hour for a stage, or null. */
const speedOf = (v: TravelValues, i: number): Fraction => {
  const c = corners(v)[i];
  return div(F(Math.abs(c.d1 - c.d0) * 60), F(c.t1 - c.t0));
};
/** The time asked, in minutes after the journey starts, and the distance there (levels 2). */
function point(v: TravelValues) {
  const c = corners(v)[v.ask.stage], m = v.ask.m ?? 0, k = v.stages[v.ask.stage].k;
  return { t: c.t0 + m * v.xPer, d: frac(c.d0 * k + (c.d1 - c.d0) * m, k) };
}
const timeText = (v: TravelValues, minutes: number) => (v.clock ? clockText(v.start + minutes) : `${minutes} minutes`);

export const travelGraph: QuestionFamily<TravelValues> = {
  id: "a7.11-travel-graph",
  version: 1,
  objective: "A7.11",
  title: "Read a travel graph",
  levels: LEVELS,

  draw(r, level) {
    const mode = r.pick(MODES);
    const miles = !!mode.miles && r.chance(0.3);
    // Level 1 uses 10, 15 or 20 minutes a square: with 30 or 60 most stops would last 30 or 60 minutes, an answer to guess.
    // 20 minutes a square is a minutes axis (no arrival time to ask), so at level 1 it comes up less often, or a
    // 20-minute stop would be too common an answer.
    const xPer = r.pick(level === 3 ? [30, 60] : level === 4 ? [10, 15, 20, 30] : level === 1 ? [10, 10, 15, 15, 20] : [10, 15, 20, 30, 60]);
    // Clock axes number every 2 cm (a clock time is about 1 cm wide, so numbers on every 1 cm line touch): 20 minutes,
    // 30 minutes, 1 hour or 2 hours. 20 minutes a square would number every 40 minutes, so it is a minutes axis.
    const clock = xPer === 60 || (xPer !== 20 && r.chance(0.75));
    const shape = mode.id !== "walk" && r.chance(0.35) ? "onway" : "visit";
    const ySq = r.pick([4, 5]);
    const yPer = r.pick(miles ? mode.yPerMiles! : mode.yPer);
    const top = ySq * yPer;
    const small = yPer / 5;
    const [lo, hi] = miles ? mode.miles! : mode.km;
    // Distances on grid crossings: multiples of a small square, whole numbers of km.
    const step = Math.max(1, small);
    const between = (a: number, b: number) => { const out: number[] = []; for (let d = Math.ceil(a / step) * step; d <= b; d += step) out.push(d); return out; };
    const far = r.pick(between(0.6 * top, top));
    if (!far) return null;
    const need = durations(level);
    // Pick how many squares a moving stage lasts so its speed is believable (and whole, for the stage asked).
    const lastFor = (dist: number, whole: boolean, durs: number[] = []) => {
      const ks = [1, 2, 3, 4].filter((k) => {
        const s = (dist * 60) / (k * xPer);
        return s >= lo && s <= hi && (!whole || Number.isInteger(s)) && (!durs.length || durs.includes(k * xPer));
      });
      // Level 1 keeps moving stages short, so stops of every length fit on the axis (stops of 1 square would cluster).
      return ks.length ? (level === 1 ? ks[0] : r.pick(ks)) : 0;
    };
    const stages: Stage[] = [];
    const moving: number[] = [];
    if (shape === "visit") {
      if (r.chance(0.5)) {
        const mid = r.pick(between(0.25 * far, 0.75 * far).filter((d) => d > 0 && d < far));
        if (!mid) return null;
        stages.push({ k: 0, to: mid }, { k: 0, to: far });
      } else stages.push({ k: 0, to: far });
      stages.push({ k: -1, to: far }, { k: 0, to: 0 });
    } else {
      const cafe = r.pick(between(0.2 * far, 0.7 * far).filter((d) => d > 0 && d < far));
      if (!cafe) return null;
      stages.push({ k: 0, to: cafe }, { k: -1, to: cafe }, { k: 0, to: far });
    }
    stages.forEach((s, i) => { if (s.k === 0) moving.push(i); });
    // The stage a speed question asks about.
    const asked = level >= 3 ? r.pick(moving) : -1;
    for (const i of moving) {
      const from = i ? stages[i - 1].to : 0;
      const k = lastFor(Math.abs(stages[i].to - from), i === asked, i === asked ? need : []);
      if (!k) return null;
      stages[i].k = k;
    }
    // The stop lasts any whole number of squares that still fits on a 6-square axis (chosen last, so long stops come
    // up as often as short ones).
    const moved = stages.reduce((n, s) => n + Math.max(0, s.k), 0);
    if (moved > 5) return null;
    stages.find((s) => s.k === -1)!.k = r.int(1, 6 - moved);
    const used = stages.reduce((n, s) => n + s.k, 0);
    const xSq = Math.min(6, used + r.int(0, 1));
    const places = placesFor(shape, farKm(far, miles));
    if (!places.length) return null;
    // Numbers every 20 minutes or every hour start on the hour (08 00, 08 20, 08 40), every 30 minutes on the half hour.
    const start = xPer === 15 ? 30 * r.int(14, 28) : 60 * r.int(7, 14);
    const v: TravelValues = { who: r.int(0, NAMES.length - 1), place: r.pick(places), mode: mode.id, miles, shape, clock, start, xPer, yPer, xSq, ySq, stages, ask: { kind: "stay", stage: flatStage({ stages } as TravelValues) } };
    if (level === 1) {
      const kinds: AskKind[] = [...(shape === "visit" ? ["stay", "far"] : ["stay", "far", "first"]) as AskKind[], ...(clock ? ["arrive" as const] : [])];
      const kind = r.pick(kinds);
      v.ask = { kind, stage: kind === "first" ? 0 : flatStage(v) };
    } else if (level === 2) {
      const options: { stage: number; m: number }[] = [];
      for (const i of moving) for (let m = 1; m < stages[i].k; m++) {
        const p = point({ ...v, ask: { kind: "distAt", stage: i, m } });
        if (mul(p.d, F(5, yPer)).d === 1 && p.d.d === 1) options.push({ stage: i, m });
      }
      if (!options.length) return null;
      const o = r.pick(options);
      v.ask = { kind: clock && r.chance(0.5) ? "timeAt" : "distAt", ...o };
    } else v.ask = { kind: "speed", stage: asked };
    return v;
  },

  problems(v, level) {
    const out: string[] = [];
    const c = corners(v);
    const mode = modeOf(v);
    const [lo, hi] = v.miles ? mode.miles ?? [0, 0] : mode.km;
    if (v.xSq < 4 || v.xSq > 6) out.push("The time axis is 4 to 6 squares, to fit a booklet column.");
    if (total(v) > v.xSq) out.push("The journey fits on the time axis.");
    if (v.ySq < 4 || v.ySq > 5) out.push("The distance axis is 4 or 5 squares.");
    const top = v.ySq * v.yPer;
    const most = Math.max(...v.stages.map((s) => s.to));
    if (most > top || most < 0.6 * top) out.push("The furthest point is at least 60% of the way up the graph.");
    for (const s of v.stages) if (mul(F(s.to), F(5, v.yPer)).d !== 1 || !Number.isInteger(s.to)) out.push("Every corner is a whole number on a grid crossing.");
    c.forEach((s, i) => {
      if (s.d0 === s.d1) { if (i === 0) out.push("The journey starts by moving."); return; }
      const sp = speedOf(v, i);
      if (sp.n / sp.d < lo || sp.n / sp.d > hi) out.push("Every moving stage has a believable speed.");
    });
    const flat = flatStage(v);
    if (flat < 0 || v.stages.filter((s, i) => i > 0 && s.to === v.stages[i - 1].to).length !== 1) out.push("The journey has exactly one stop.");
    if (v.shape === "visit" && v.stages[v.stages.length - 1].to !== 0) out.push("A visit ends back at home.");
    if (v.shape === "onway" && !(v.stages[2]?.to > v.stages[0].to)) out.push("After the stop the journey goes on, further from home.");
    // Two moving stages one after the other at the same speed would read as one stage.
    for (let i = 1; i < c.length; i++) if (c[i].d0 !== c[i].d1 && c[i - 1].d0 !== c[i - 1].d1 && Math.sign(c[i].d1 - c[i].d0) === Math.sign(c[i - 1].d1 - c[i - 1].d0)) {
      const a = speedOf(v, i - 1), b = speedOf(v, i);
      if (a.n * b.d === b.n * a.d) out.push("Two stages in a row have different speeds.");
    }
    if (v.clock && (v.start % 30 || v.start < 7 * 60 || v.start + v.xSq * v.xPer > 20 * 60)) out.push("A clock journey starts on the half hour between 07 00 and 14 00.");
    if (!v.clock && v.xPer > 30) out.push("A minutes axis goes up in at most 30 minutes a square.");
    if (v.clock && v.xPer === 20) out.push("A clock axis goes up in 10, 15, 30 or 60 minutes a square.");
    if (v.clock && v.xPer !== 15 && v.start % 60) out.push("A clock axis numbered every 20 minutes or every hour starts on the hour.");
    if (!placesFor(v.shape, farKm(most, v.miles)).includes(v.place)) out.push("The place is believable for how far away it is.");
    if (travelGraphProblems(travelSpec(v)).length) out.push("The travel mode can draw this journey.");
    const want = level === 1 ? ["stay", "far", "first", "arrive"] : level === 2 ? ["distAt", "timeAt"] : ["speed"];
    if (!want.includes(v.ask.kind)) out.push("The question asked belongs to another level.");
    if (v.ask.kind === "arrive" && !v.clock) out.push("A time of day is asked only on a clock axis.");
    const as = c[v.ask.stage];
    if (!as) out.push("The question asks about a stage of the journey.");
    else if (v.ask.kind === "stay" || v.ask.kind === "far" || v.ask.kind === "arrive") { if (v.ask.stage !== flat) out.push("The stop is the flat stage."); }
    else if (v.ask.kind === "first") { if (v.shape !== "onway" || v.ask.stage !== 0) out.push("The first stage goes to the stop on the way."); }
    else if (as.d0 === as.d1) out.push("The stage asked about is not the stop.");
    if (level === 2 && as) {
      const m = v.ask.m ?? 0;
      if (m < 1 || m >= v.stages[v.ask.stage].k) out.push("The time asked is on a 1 cm line in the middle of a stage.");
      const p = point(v);
      if (p.d.d !== 1 || mul(p.d, F(5, v.yPer)).d !== 1) out.push("The distance read is a whole number on a grid crossing.");
      if (v.ask.kind === "timeAt" && !v.clock) out.push("A time is asked only on a clock axis.");
    }
    if (level >= 3 && as) {
      const dur = as.t1 - as.t0;
      if (!durations(level).includes(dur)) out.push(level === 3 ? "The stage lasts 1, 2 or 3 hours." : "The stage lasts 15, 20, 30, 45 or 90 minutes.");
      if (speedOf(v, v.ask.stage).d !== 1) out.push("The speed is a whole number.");
      if (level === 4) {
        const g = gcd(dur, 60);
        if (60 % dur && dur % 60 && (Math.abs(as.d1 - as.d0) * g) % dur) out.push("The distance in the ratio table's middle row is whole.");
      }
    }
    if (v.who < 0 || v.who >= NAMES.length) out.push("The traveller is one of the names.");
    return out;
  },

  answer(v) {
    const c = corners(v)[v.ask.stage];
    switch (v.ask.kind) {
      case "stay": case "first": return `${c.t1 - c.t0} minutes`;
      case "far": return `${val(F(c.d1))} ${unitOf(v)}`;
      case "arrive": return timeText(v, c.t0);
      case "distAt": return `${val(point(v).d)} ${unitOf(v)}`;
      case "timeAt": return timeText(v, point(v).t);
      case "speed": return `${val(speedOf(v, v.ask.stage))} ${speedUnit(v)}`;
    }
  },

  // A second way: count small squares on the graph (5 to a 1 cm square).
  check(v) {
    let across = 0;
    for (let i = 0; i < v.ask.stage; i++) across += 5 * v.stages[i].k;
    const s = v.stages[v.ask.stage], before = v.ask.stage ? v.stages[v.ask.stage - 1].to : 0;
    const upSq = (d: Fraction) => mul(d, F(5, v.yPer));
    const minutesOf = (sq: number) => (sq * v.xPer) / 5;
    const distOf = (sq: Fraction) => mul(sq, F(v.yPer, 5));
    switch (v.ask.kind) {
      case "stay": case "first": return `${minutesOf(5 * s.k)} minutes`;
      case "far": return `${val(distOf(upSq(F(s.to))))} ${unitOf(v)}`;
      case "arrive": return timeText(v, minutesOf(across));
      case "distAt": case "timeAt": {
        // Along the stage m of its k squares: up by the same share of its rise.
        const m = v.ask.m ?? 0;
        across += 5 * m;
        const rise = upSq(F(s.to - before));
        const atUp = add(upSq(F(before)), mul(rise, F(m, s.k)));
        return v.ask.kind === "distAt" ? `${val(distOf(atUp))} ${unitOf(v)}` : timeText(v, minutesOf(across));
      }
      case "speed": {
        const rise = upSq(F(Math.abs(s.to - before))), run = 5 * s.k;
        // Rise ÷ run small squares, each up square yPer ÷ 5 a distance and each across square xPer ÷ 5 minutes, × 60.
        const perMinute = div(mul(rise, F(v.yPer, 5)), F(minutesOf(run)));
        return `${val(mul(perMinute, F(60)))} ${speedUnit(v)}`;
      }
    }
  },

  key: (v) => JSON.stringify([v.mode, v.miles, v.shape, v.clock, v.clock ? v.start : 0, v.xPer, v.yPer, v.xSq, v.ySq, v.stages.map((s) => [s.k, s.to]), v.ask.kind, v.ask.stage, v.ask.m ?? 0]),
  features: (v): Features => ({ ask: v.ask.kind, mode: v.mode, axis: v.clock ? "clock" : "minutes", shape: v.shape, minutesPerSquare: v.xPer }),

  card(v, template) {
    const help = helpOf(template);
    const [name, he, his] = NAMES[v.who];
    const He = he[0].toUpperCase() + he.slice(1);
    const mode = modeOf(v);
    const unit = unitOf(v);
    const place = v.shape === "visit" ? PLACES[v.place][0].replace("{p}", his) : DESTINATIONS[v.place];
    const at = v.shape === "visit" ? PLACES[v.place][1].replace("{p}", his) : "the cafe";
    const c = corners(v);
    // The graph: the travel mode's axes and titles at a scale that fits a column.
    const spec = travelSpec(v);
    const x = axis(v.xSq, v.xPer, TIME_TITLE[spec.time], v.clock ? { origin: v.start, format: "time", labelEvery: 2 } : {});
    const y = axis(v.ySq, v.yPer, travelValueTitle(spec));
    const pts = [{ x: v.clock ? v.start : 0, y: 0 }, ...c.map((s) => ({ x: (v.clock ? v.start : 0) + s.t1, y: s.d1 }))];
    const objects: unknown[] = [{ kind: "curve", points: pts }];
    if (v.ask.kind === "distAt" || v.ask.kind === "timeAt") {
      const p = point(v);
      objects.push({ kind: "reading", at: { x: (v.clock ? v.start : 0) + p.t, y: p.d.n / p.d.d }, read: v.ask.kind === "distAt" ? "y" : "x", answerOnly: true });
    }
    const g = graph(x, y, objects);
    // The story, as the papers tell it.
    const stem = v.shape === "visit"
      ? [`${name} ${mode.past} from ${his} home to ${place}.`, `${He} stayed there, then ${mode.past} home.`]
      : [`${name} ${mode.past} from ${his} home to ${place}.`, `On the way, ${he} stopped at a cafe.`];
    const D = (n: number | Fraction) => `${val(typeof n === "number" ? F(n) : n)}${NB}${unit}`;
    const s = c[v.ask.stage];
    let ask = "", answer: Item;
    const p = v.ask.kind === "distAt" || v.ask.kind === "timeAt" ? point(v) : undefined;
    switch (v.ask.kind) {
      case "stay": ask = `For how many minutes did ${name} ${v.shape === "visit" ? "stay at" : "stop at"} ${at}?`; answer = line(String(s.t1 - s.t0), "minutes"); break;
      case "far": ask = `Write down the distance from ${name}’s home to ${at}.`; answer = line(val(F(s.d1)), unit); break;
      case "arrive": ask = `At what time did ${name} arrive at ${at}?`; answer = line(clockText(v.start + s.t0)); break;
      case "first": ask = `How many minutes did ${name} take to ${mode.verb} to the cafe?`; answer = line(String(s.t1 - s.t0), "minutes"); break;
      case "distAt": ask = `How far is ${name} from home ${v.clock ? `at ${clockText(v.start + p!.t)}` : `after ${p!.t} minutes`}?`; answer = line(val(p!.d), unit); break;
      case "timeAt": {
        const leg = v.shape === "onway" ? "" : s.d1 > s.d0 ? `On the way to ${at}, a` : "On the way home, a";
        ask = `${leg || "A"}t what time is ${name} ${D(p!.d)} from home?`;
        answer = line(clockText(v.start + p!.t)); break;
      }
      case "speed": {
        const dur = s.t1 - s.t0, hours = dur % 60 === 0 ? `${dur / 60} hour${dur === 60 ? "" : "s"}` : `${dur} minutes`;
        const which = v.ask.stage === 0 ? `for the first ${dur === 60 ? "hour" : hours} of ${his} journey`
          : v.shape === "visit" && v.ask.stage === v.stages.length - 1 ? `on ${his} journey home`
          : v.clock ? `between ${clockText(v.start + s.t0)} and ${clockText(v.start + s.t1)}` : `between ${s.t0} and ${s.t1} minutes`;
        ask = `Work out ${name}’s speed, in ${speedUnit(v)}, ${which}.`;
        answer = line(val(speedOf(v, v.ask.stage)), speedUnit(v)); break;
      }
    }
    const helpItems: Item[] = [];
    // A one-hour stage needs no table (60 minutes is already the hour): working space only.
    if (v.ask.kind === "speed") { if (c[v.ask.stage].t1 - c[v.ask.stage].t0 !== 60) helpItems.push(speedTable(v, help)); }
    else if (help !== "none") {
      const acrossHint = v.ask.kind === "stay" || v.ask.kind === "first" || v.ask.kind === "timeAt" || v.ask.kind === "arrive";
      helpItems.push(acrossHint ? line(val(F(v.xPer, 5)), "minutes", "One small square =") : line(val(F(v.yPer, 5)), unit, "One small square ="));
    }
    return card([text(stem[0]), text(stem[1]), text("Here is the travel graph for " + `${his} journey.`), g, askItem(ask), ...helpItems, working(helpItems.length ? 8 : 14), answer!]);
  },

  checkTemplate: checkGraphTemplate,
};

/** The travel mode's own spec for this journey (so the travel mode could draw it). */
function travelSpec(v: TravelValues): TravelGraphSpec {
  return {
    kind: "distance", time: v.clock ? "clock" : "minutes", ...(v.clock ? { startTime: v.start } : {}),
    unit: v.miles ? "miles" : "km", place: "home", startValue: 0,
    stages: corners(v).map((s) => ({ duration: s.t1 - s.t0, value: s.d1 })),
  };
}

/**
 * The school method for a speed: a ratio table of time (minutes) and distance, through to 60 minutes. The stage's
 * minutes and distance are read from the graph and the multipliers are the method, so they are blank at every help
 * (sign-off review, 16 Dec 2026). Full help prints the headings and the 60-minute row the table works towards; frame
 * only the headings; none blank paper of the table's size (the whole table on the answers copy).
 */
function speedTable(v: TravelValues, help: "full" | "frame" | "none"): Item {
  const c = corners(v)[v.ask.stage];
  const dur = c.t1 - c.t0, dist = Math.abs(c.d1 - c.d0), speed = (dist * 60) / dur;
  const h = (s: string) => `[${s}]`;
  const sixty = help === "full" ? "60" : h("60");
  const unit = v.miles ? "Miles" : "km";
  if (60 % dur === 0 || dur % 60 === 0) {
    const stepText = dur < 60 ? `× ${60 / dur}` : `÷ ${dur / 60}`;
    return unitRatio(["Minutes", unit], [[h(String(dur)), h(String(dist))], [sixty, h(String(speed))]], [h(stepText)], help === "none");
  }
  const g = gcd(dur, 60);
  return unitRatio(["Minutes", unit], [[h(String(dur)), h(String(dist))], [h(String(g)), h(String((dist * g) / dur))], [sixty, h(String(speed))]], [h(`÷ ${dur / g}`), h(`× ${60 / g}`)], help === "none");
}

export const A7_TRAVEL = [travelGraph] as unknown as QuestionFamily<never>[];
