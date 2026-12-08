import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_MINUTES, START_MINUTES } from "./ribbonParts";

/**
 * The Display clock (Tim, 3 to 6 Dec 2026). It lives with Present, not the ribbon, so leaving Display and coming
 * straight back with "Back to Display" keeps the time running; any other way into Display starts afresh (`fresh`).
 * The timer always opens on 5 minutes; the stopwatch counts up from 0:00. Time is worked out from the computer's
 * clock, so pauses and a busy or hidden tab never make it drift. The chime choice and where the big board clock was
 * left are kept on this computer.
 */
const CHIME_KEY = "present-clock-chime";
const BOARD_KEY = "present-board-clock";
export type BoardSpot = { x: number; y: number };
const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const keep = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Only a convenience. */ } };

/** One sound context, made or woken by the tap on Start, so browsers that need a tap before sound (Safari, iPad)
 *  still let the chime play when time is up. */
let audio: AudioContext | null = null;
function wakeAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
  } catch { /* No sound is fine. */ }
}
/** A soft two-note chime. */
function chime() {
  try {
    wakeAudio();
    const ctx = audio;
    if (!ctx) return;
    [[880, 0], [660, 0.35]].forEach(([f, at]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.9);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 1);
    });
  } catch { /* No sound is fine. */ }
}

/** The clock's state: seconds counted before the current run, and when the current run started (null if stopped). */
type Run = { watch: boolean; length: number; banked: number; since: number | null };
const START: Run = { watch: false, length: START_MINUTES * 60, banked: 0, since: null };
const elapsed = (r: Run, now: number) => r.banked + (r.since === null ? 0 : Math.max(0, Math.floor((now - r.since) / 1000)));
const stopAt = (r: Run): Run => ({ ...r, banked: elapsed(r, Date.now()), since: null });
/** A timer that has started (running, or paused part way) and has not yet run out. */
const midway = (r: Run) => !r.watch && (r.since !== null || r.banked > 0) && r.banked < r.length;
/**
 * ± a minute (Tim, 8 Dec 2026): on a timer that has started, the minute is added to or taken from the time left and
 * the timer carries on as it was, running or paused. It never takes the last minute away (− 1 min needs more than a
 * minute left) and never leaves more than an hour to go. A timer not yet started, or run out, gets a new length.
 */
export function canNudge(r: Run, by: 1 | -1, now: number): boolean {
  if (!midway(r)) return by < 0 ? r.length > 60 : r.length < MAX_MINUTES * 60;
  const after = r.length - elapsed(r, now) + by * 60;
  return after >= 1 && after <= MAX_MINUTES * 60;
}
export function nudgeRun(r: Run, by: 1 | -1, now: number): Run {
  if (!canNudge(r, by, now)) return r;
  if (!midway(r)) return { ...r, length: r.length + by * 60, banked: 0, since: null };
  return { ...r, length: r.length + by * 60 };
}
export type { Run as DisplayRun };

export function useDisplayClock() {
  const [run, setRun] = useState<Run>(START);
  const [now, setNow] = useState(() => Date.now());
  const [board, setBoard] = useState(false);
  const [spot, setSpotState] = useState<BoardSpot | null>(() => read<BoardSpot | null>(BOARD_KEY, null));
  const [sound, setSoundState] = useState(() => read(CHIME_KEY, false));
  const soundRef = useRef(sound); soundRef.current = sound;
  const running = run.since !== null;
  // Redraw a few times a second while running; the time shown comes from the computer's clock.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);
  const passed = elapsed(run, now);
  const left = Math.max(0, run.length - passed);
  const done = !run.watch && left === 0;
  // The moment a running timer reaches 0:00 it stops, with the chime if the teacher ticked it.
  useEffect(() => {
    if (!done || !running) return;
    if (soundRef.current) chime();
    setRun((r) => ({ ...r, banked: r.length, since: null }));
  }, [done, running]);
  const setMinutes = useCallback((m: number) => setRun((r) => ({ ...r, length: Math.min(MAX_MINUTES, Math.max(1, m)) * 60, banked: 0, since: null })), []);
  const nudge = useCallback((by: 1 | -1) => { const t = Date.now(); setNow(t); setRun((r) => nudgeRun(r, by, t)); }, []);
  const reset = useCallback(() => setRun((r) => ({ ...r, banked: 0, since: null })), []);
  const setWatch = useCallback((w: boolean) => setRun((r) => (r.watch === w ? r : { ...r, watch: w, banked: 0, since: null })), []);
  // Start or pause; a timer that has run out starts again from its length.
  const toggle = useCallback(() => {
    wakeAudio();
    const t = Date.now();
    setNow(t);
    setRun((r) => {
      if (r.since !== null) return stopAt(r);
      const over = !r.watch && r.banked >= r.length;
      return { ...r, banked: over ? 0 : r.banked, since: t };
    });
  }, []);
  /** Display opened afresh (not with Back to Display): Timer on 5 minutes, stopped, and no clock on the board. */
  const fresh = useCallback(() => { setRun(START); setBoard(false); }, []);
  const setSpot = useCallback((s: BoardSpot) => { setSpotState(s); keep(BOARD_KEY, s); }, []);
  const setSound = useCallback((on: boolean) => { setSoundState(on); keep(CHIME_KEY, on); }, []);
  return { watch: run.watch, setWatch, length: run.length, minutes: run.length / 60, left, up: passed, running, done, shown: run.watch ? passed : left, setMinutes, nudge, canLess: canNudge(run, -1, now), canMore: canNudge(run, 1, now), reset, toggle, fresh, board, setBoard, spot, setSpot, sound, setSound };
}
export type DisplayClock = ReturnType<typeof useDisplayClock>;
