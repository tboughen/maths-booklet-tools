/**
 * Relative frequency on the board (docs/tools/LIVE-TOOLS.md "Relative frequency"; Tim, 18 Dec 2026): roll a dice, spin
 * a spinner or take a counter from a bag many times, a batch a step, and watch the relative frequency settle. The
 * probability's line comes only when the teacher asks for it. Trials are drawn from a seed in the address, so the same
 * link (and Step back, and the saved view) always gives the same results.
 */
import type { DiagramDocumentV1, GraphObject } from "../../../packages/graph-core/src/types";
import { newBag, newDice, newSpinner, RENDERER_VERSION, validate, value, type Envelope } from "../../../packages/probability-objects-core/src/index";

export type ChanceObject = "dice" | "spinner" | "bag";
export type ChanceSetup = {
  obj: ChanceObject;
  /** Spinner: equal sections numbered 1 to n. */
  n: number;
  /** Dice or spinner: the numbers that count, such as [6] or [2, 4, 6]. A bag counts its red counters. */
  hit: number[];
  /** Bag: red and blue counters. */
  red: number;
  blue: number;
  /** Trials a step. */
  batch: number;
  seed: number;
  /** A hidden true probability, for "is it fair?": left out, the object is fair. */
  p?: number;
};
export const BATCHES = [1, 5, 10, 20, 50] as const;
export const BATCH_STEPS = 20;

const parseHit = (s: string | null, max: number) => [...new Set((s ?? "").split(/[^0-9]+/).map(Number).filter((h) => Number.isInteger(h) && h >= 1 && h <= max))].sort((a, b) => a - b);

/** The setup a link describes; anything missing or out of range falls back to rolling a fair dice for a 6, 10 at a time. */
export function readChance(params: URLSearchParams): ChanceSetup {
  const int = (k: string, d: number, lo: number, hi: number) => {
    const v = Number(params.get(k));
    return params.has(k) && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
  };
  const raw = params.get("obj");
  const obj: ChanceObject = raw === "spinner" || raw === "bag" ? raw : "dice";
  const n = int("n", 4, 2, 8);
  const max = obj === "dice" ? 6 : n;
  let hit = parseHit(params.get("hit"), max);
  if (!hit.length || hit.length === max) hit = [obj === "dice" ? 6 : 1];
  const batch = BATCHES.includes(Number(params.get("batch")) as (typeof BATCHES)[number]) ? Number(params.get("batch")) : 10;
  const pv = Number(params.get("p"));
  const p = params.has("p") && Number.isFinite(pv) && pv > 0 && pv < 1 ? Math.round(pv * 100) / 100 : undefined;
  return { obj, n, hit, red: int("red", 3, 1, 10), blue: int("blue", 2, 1, 10), batch, seed: int("seed", 1, 1, 999999), ...(p !== undefined ? { p } : {}) };
}
export function writeChance(s: ChanceSetup): URLSearchParams {
  const q = new URLSearchParams({ obj: s.obj });
  if (s.obj === "spinner") q.set("n", String(s.n));
  if (s.obj === "bag") { q.set("red", String(s.red)); q.set("blue", String(s.blue)); } else q.set("hit", s.hit.join("-"));
  q.set("batch", String(s.batch));
  q.set("seed", String(s.seed));
  if (s.p !== undefined) q.set("p", String(s.p));
  return q;
}

/** The probability the object gives if it is fair, as a fraction (top, bottom), unsimplified (N15). */
export function fairProbability(s: ChanceSetup): [number, number] {
  if (s.obj === "bag") return [s.red, s.red + s.blue];
  return [s.hit.length, s.obj === "dice" ? 6 : s.n];
}
/** The probability the trials are drawn with: the hidden one, or the fair one. */
export const trueProbability = (s: ChanceSetup) => s.p ?? fairProbability(s)[0] / fairProbability(s)[1];

/** A small seeded generator (mulberry32): the same seed always gives the same trials. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Successes after each batch: the running total, one entry a step. */
export function runningHits(s: ChanceSetup): number[] {
  const next = random(s.seed * 7919 + s.batch), p = trueProbability(s);
  const out: number[] = [];
  let hits = 0;
  for (let step = 0; step < BATCH_STEPS; step++) {
    for (let i = 0; i < s.batch; i++) if (next() < p) hits++;
    out.push(hits);
  }
  return out;
}

/** What the class has seen: batches run, and whether the probability's line is drawn. */
export type ChanceView = { runs: number; line: boolean };
export const chanceStart = (): ChanceView => ({ runs: 0, line: false });
export function fitChanceView(v: unknown): ChanceView {
  const raw = (v && typeof v === "object" ? v : {}) as { runs?: unknown; line?: unknown };
  const runs = Number.isInteger(raw.runs) ? Math.max(0, Math.min(BATCH_STEPS, raw.runs as number)) : 0;
  return { runs, line: runs === BATCH_STEPS && raw.line === true };
}
export const chanceSteps = () => BATCH_STEPS + 1;
export const chanceAt = (v: ChanceView) => v.runs + (v.line ? 1 : 0);
export const chanceNext = (v: ChanceView): ChanceView => (v.runs < BATCH_STEPS ? { runs: v.runs + 1, line: false } : { runs: v.runs, line: true });
export const chanceBack = (v: ChanceView): ChanceView => (v.line ? { ...v, line: false } : { runs: Math.max(0, v.runs - 1), line: false });
export const chanceNextName = (s: ChanceSetup, v: ChanceView) => (v.runs < BATCH_STEPS ? (s.batch === 1 ? "Next trial" : `Next ${s.batch} trials`) : "Probability");

/** The totals so far: trials, successes and relative frequency (null before any trial). */
export function chanceTotals(s: ChanceSetup, v: ChanceView) {
  const trials = v.runs * s.batch, hits = v.runs ? runningHits(s)[v.runs - 1] : 0;
  return { trials, hits, rf: trials ? hits / trials : null };
}

/** The relative frequency graph so far, drawn by graph-core: a cross a batch, joined, and the probability dashed. */
export function chanceDocument(s: ChanceSetup, v: ChanceView): DiagramDocumentV1 {
  const hits = runningHits(s).slice(0, v.runs);
  const pts = hits.map((h, i) => ({ x: (i + 1) * s.batch, y: Math.round((h / ((i + 1) * s.batch)) * 1000) / 1000 }));
  const objects: GraphObject[] = pts.map((p, i) => ({ id: `p${i}`, kind: "point", position: p }));
  if (pts.length > 1) objects.push({ id: "join", kind: "curve", points: pts });
  if (v.line) {
    const [t, b] = fairProbability(s);
    objects.push({ id: "prob", kind: "straight", display: "segment", strokeStyle: "dashed", start: { x: 0, y: t / b }, end: { x: BATCH_STEPS * s.batch, y: t / b }, equationVisible: false });
  }
  return {
    version: 1,
    styleProfile: "portable-v1",
    axes: {
      x: { negativeSquares: 0, positiveSquares: BATCH_STEPS, unitsPerSquare: s.batch, labelEvery: 2, title: "Number of trials" },
      y: { negativeSquares: 0, positiveSquares: 10, unitsPerSquare: 0.1, labelEvery: 1, title: "Relative frequency", titleAbove: true },
    },
    originLabel: "0",
    objects,
  };
}

/** The object as the Spinners, dice and bags tool draws it; the outcomes that count are shaded grey. */
export function chancePicture(s: ChanceSetup): Envelope {
  const o =
    s.obj === "bag"
      ? { ...newBag("o1"), groups: [{ label: value("R"), fill: "none" as const, count: s.red }, { label: value("B"), fill: "grey" as const, count: s.blue }] }
      : s.obj === "spinner"
        ? { ...newSpinner("o1", Array.from({ length: s.n }, (_, i) => String(i + 1))), sizeMm: 50 }
        : { ...newDice("o1", "faces"), sizeMm: 16 };
  if (o.type === "spinner") o.sectors = o.sectors.map((sec, i) => ({ ...sec, fill: s.hit.includes(i + 1) ? ("grey" as const) : ("none" as const) }));
  return validate({ kind: "probability-objects", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: { objects: [o] } });
}
/** What counts as a success, in words for the table's heading. */
export function eventName(s: ChanceSetup): string {
  if (s.obj === "bag") return "red";
  const list = s.hit.map(String);
  return list.length === 1 ? `a ${list[0]}` : `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
}

/** The sections that still count after the spinner loses some: never none, never all of them (then success is certain). */
export function fewerSections(hit: readonly number[], n: number): number[] {
  const kept = hit.filter((h) => h <= n);
  return kept.length && kept.length < n ? kept : kept.length ? kept.slice(0, n - 1) : [1];
}
