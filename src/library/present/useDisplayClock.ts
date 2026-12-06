import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_MINUTES, START_MINUTES } from "./ribbonParts";

/**
 * The Display clock (Tim, 3 to 6 Dec 2026). It lives with Present, not the ribbon, so leaving Display and coming
 * straight back with "Back to Display" keeps the time running. The timer always opens on 5 minutes; the stopwatch
 * counts up from 0:00. The chime choice and where the big board clock was left are kept on this computer.
 */
const CHIME_KEY = "present-clock-chime";
const BOARD_KEY = "present-board-clock";
export type BoardSpot = { x: number; y: number };
const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const keep = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Only a convenience. */ } };

/** A soft two-note chime. Browsers allow sound after a tap, and the teacher tapped Start. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[880, 0], [660, 0.35]].forEach(([f, at]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.9);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 1);
    });
    window.setTimeout(() => void ctx.close().catch(() => undefined), 2000);
  } catch { /* No sound is fine. */ }
}

export function useDisplayClock() {
  const [watch, setWatchState] = useState(false);
  const [length, setLength] = useState(START_MINUTES * 60);
  const [left, setLeft] = useState(START_MINUTES * 60);
  const [up, setUp] = useState(0);
  const [running, setRunning] = useState(false);
  const [board, setBoard] = useState(false);
  const [spot, setSpotState] = useState<BoardSpot | null>(() => read<BoardSpot | null>(BOARD_KEY, null));
  const [sound, setSoundState] = useState(() => read(CHIME_KEY, false));
  const soundRef = useRef(sound); soundRef.current = sound;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => (watch ? setUp((s) => s + 1) : setLeft((s) => (s > 0 ? s - 1 : 0))), 1000);
    return () => window.clearInterval(id);
  }, [running, watch]);
  const done = !watch && left === 0;
  // The moment a running timer reaches 0:00 it stops, with the chime if the teacher ticked it.
  useEffect(() => { if (!done || !running) return; if (soundRef.current) chime(); setRunning(false); }, [done, running]);
  const setMinutes = useCallback((m: number) => { const s = Math.min(MAX_MINUTES, Math.max(1, m)) * 60; setLength(s); setLeft(s); setRunning(false); }, []);
  const reset = useCallback(() => { setRunning(false); setUp(0); setLeft(length); }, [length]);
  const setWatch = useCallback((w: boolean) => { setRunning(false); setWatchState(w); }, []);
  // Start or pause; a timer that has run out starts again from its length.
  const toggle = useCallback(() => { if (done) { setLeft(length); setRunning(true); } else setRunning((r) => !r); }, [done, length]);
  const setSpot = useCallback((s: BoardSpot) => { setSpotState(s); keep(BOARD_KEY, s); }, []);
  const setSound = useCallback((on: boolean) => { setSoundState(on); keep(CHIME_KEY, on); }, []);
  return { watch, setWatch, length, minutes: length / 60, left, up, running, done, shown: watch ? up : left, setMinutes, reset, toggle, board, setBoard, spot, setSpot, sound, setSound };
}
export type DisplayClock = ReturnType<typeof useDisplayClock>;
