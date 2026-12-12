/**
 * Pen latency numbers for the pen lab (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md). A recorder collects what the ink
 * layer reports through the pen probe, plus one tick per screen frame, and sums it up:
 *
 * - input to drawn: from the pen event (its time stamp, when the browser received it) to the moment the live stroke's
 *   drawing was put on the page;
 * - input to frame: to the start of the next frame after that, which is the frame that paints it. The screen shows
 *   it about one refresh later, which no page can see, so the camera test measures the whole path;
 * - slow frames: frames while drawing that took over 25 ms, so at least one 60 Hz refresh was missed (a fixed
 *   limit, because a headless test browser paces frames irregularly and an estimated refresh rate misleads);
 * - prediction: how far ahead the browser guessed and how far its guess landed from where the pen really went.
 *
 * Everything is in milliseconds and CSS pixels. Nothing here is saved or sent anywhere.
 */
import type { PenProbe } from "./penProbe";

/** A frame longer than this missed at least one refresh of a 60 Hz screen. */
export const SLOW_FRAME = 25;

interface Move { t: number; readings: number; drawn?: number; frame?: number }
interface Reading { t: number; x: number; y: number }
interface Guess { from: number; t: number; x: number; y: number; stroke: number }

export interface PenLatencySummary {
  strokes: number;
  events: number;
  readingsPerEvent: number;
  eventsPerSecond: number;
  inputToDrawn: { median: number; p95: number };
  inputToFrame: { median: number; p95: number; max: number };
  frames: { interval: number; slow: number; slowShare: number };
  prediction: { guesses: number; lead: number; error: { median: number; p95: number } };
}

const round = (v: number, places = 1) => Number.isFinite(v) ? Math.round(v * 10 ** places) / 10 ** places : 0;
export function quantile(values: readonly number[], q: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b), at = (sorted.length - 1) * q, low = Math.floor(at), high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

/** Where the pen was at time t, from the readings of one stroke (undefined outside them). */
export function positionAt(readings: readonly Reading[], t: number): { x: number; y: number } | undefined {
  if (readings.length < 2 || t < readings[0].t || t > readings[readings.length - 1].t) return undefined;
  let i = 1;
  while (readings[i].t < t) i++;
  const a = readings[i - 1], b = readings[i], k = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

export function createPenRecorder(now: () => number = () => performance.now()) {
  let moves: Move[] = [], waitingDraw: Move[] = [], waitingFrame: Move[] = [];
  let strokes: Reading[][] = [], guesses: Guess[] = [], gaps: number[] = [], refresh: number[] = [];
  let lastFrame: number | undefined, penDown = false, liftedAt = -Infinity;
  const probe: PenProbe = {
    moved(event, readings, predicted) {
      if (!penDown) { penDown = true; strokes.push([]); }
      const move: Move = { t: event.timeStamp, readings: readings.length };
      moves.push(move); waitingDraw.push(move);
      const stroke = strokes[strokes.length - 1];
      for (const r of readings) stroke.push({ t: r.timeStamp, x: r.clientX, y: r.clientY });
      for (const p of predicted) guesses.push({ from: event.timeStamp, t: p.timeStamp, x: p.clientX, y: p.clientY, stroke: strokes.length - 1 });
    },
    drawn() {
      const at = now();
      for (const move of waitingDraw) { move.drawn = at; waitingFrame.push(move); }
      waitingDraw = [];
    },
    // Events still waiting when the pen lifts are drawn as finished ink, not as the live stroke: they are left out.
    lifted() { penDown = false; liftedAt = now(); waitingDraw = []; },
  };
  return {
    probe,
    /** Call at the start of every frame (requestAnimationFrame). */
    frame() {
      const at = now();
      for (const move of waitingFrame) move.frame = at;
      waitingFrame = [];
      // Frame gaps count only while the pen draws (and just after it lifts, while the last of the ink paints).
      // The screen's refresh interval comes from all recent frames, drawing or not.
      if (lastFrame !== undefined) {
        if (penDown || at - liftedAt < 100) gaps.push(at - lastFrame);
        refresh.push(at - lastFrame);
        if (refresh.length > 240) refresh.shift();
      }
      lastFrame = at;
    },
    reset() {
      moves = []; waitingDraw = []; waitingFrame = []; strokes = []; guesses = []; gaps = []; refresh = []; penDown = false;
      lastFrame = undefined;
    },
    summary(): PenLatencySummary {
      const drawn = moves.filter(m => m.drawn !== undefined).map(m => m.drawn! - m.t);
      const framed = moves.filter(m => m.frame !== undefined).map(m => m.frame! - m.t);
      const slow = gaps.filter(gap => gap > SLOW_FRAME).length;
      const errors: number[] = [], leads: number[] = [];
      for (const g of guesses) {
        if (g.t <= g.from) continue;
        const real = positionAt(strokes[g.stroke] ?? [], g.t);
        if (!real) continue;
        errors.push(Math.hypot(real.x - g.x, real.y - g.y)); leads.push(g.t - g.from);
      }
      // Time the pen was actually moving: each stroke's own span, without the pauses between strokes.
      const seconds = strokes.reduce((n, r) => n + (r.length > 1 ? r[r.length - 1].t - r[0].t : 0), 0) / 1000;
      return {
        strokes: strokes.length,
        events: moves.length,
        readingsPerEvent: round(moves.reduce((n, m) => n + m.readings, 0) / (moves.length || 1), 2),
        eventsPerSecond: seconds > 0 ? round(moves.length / seconds) : 0,
        inputToDrawn: { median: round(quantile(drawn, 0.5)), p95: round(quantile(drawn, 0.95)) },
        inputToFrame: { median: round(quantile(framed, 0.5)), p95: round(quantile(framed, 0.95)), max: round(Math.max(0, ...framed)) },
        frames: { interval: round(quantile(refresh, 0.5)), slow, slowShare: round(slow / (gaps.length || 1), 3) },
        prediction: { guesses: errors.length, lead: round(quantile(leads, 0.5)), error: { median: round(quantile(errors, 0.5)), p95: round(quantile(errors, 0.95)) } },
      };
    },
  };
}
export type PenRecorder = ReturnType<typeof createPenRecorder>;
