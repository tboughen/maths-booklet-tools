/**
 * One shared, gentle clock for the sparkle pens' moving glitter (Tim, 1 Dec 2026: the ink lagged on a school laptop).
 * Every page and the tracing paper share this one loop instead of each running its own animations at the screen's
 * full rate. It ticks about 24 times a second, drops to 12 for the rest of the visit when the computer is struggling,
 * and holds still while a pointer is pressed, so drawing, dragging a tool or scrolling by touch get the whole computer.
 * The glitter carries on from where it stopped, never jumping ahead. It runs whatever the computer's reduced-motion
 * setting (Tim's choice, 1 Dec 2026): the movement is slow drifting and twinkling, never flashing.
 */
export type SparkleTick = (ms: number) => void;

const ticks = new Set<SparkleTick>();
const pressed = new Set<number>();
const FAST = 1000 / 24, SLOW = 1000 / 12;
let timer: ReturnType<typeof setTimeout> | undefined, frame = 0, due = 0, lastTick = 0, elapsed = 0, late = 0, step = FAST, listening = false;

/** Milliseconds of glitter movement so far, counting only the time the glitter was moving. */
export const sparkleTime = () => elapsed;

// A timer wakes the loop only when a tick is due, then waits for the next screen frame to paint it. A loop asking for
// every screen frame would keep a slow computer busy even between ticks.
function schedule() { due = performance.now() + step; timer = setTimeout(() => { timer = undefined; frame = requestAnimationFrame(run); }, step); }

function run(now: number) {
  frame = 0;
  // How late ticks arrive, on average: when they stay late the computer is struggling, so tick less for the visit.
  late = late * 0.9 + Math.max(0, Math.min(now - due, 500)) * 0.1;
  if (late > 25) step = SLOW;
  // A long pause (a hidden tab, a busy moment) carries on from where it was.
  if (!pressed.size) { elapsed += Math.min(now - lastTick, 250); for (const tick of ticks) tick(elapsed); }
  lastTick = now;
  schedule();
}

const down = (e: PointerEvent) => { pressed.add(e.pointerId); };
const up = (e: PointerEvent) => { pressed.delete(e.pointerId); };
// A button released outside the window never sends its pointerup; the next move with no button down ends it.
const move = (e: PointerEvent) => { if (!e.buttons && pressed.size) pressed.delete(e.pointerId); };
const clear = () => pressed.clear();

function listen(on: boolean) {
  if (on === listening || typeof window === "undefined") return;
  listening = on;
  if (on) {
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true); window.addEventListener("pointermove", move, true);
    window.addEventListener("blur", clear);
  } else {
    window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true); window.removeEventListener("pointermove", move, true);
    window.removeEventListener("blur", clear);
  }
}

/** Runs `tick` with the glitter time on every shared tick until the returned function is called. */
export function onSparkleTick(tick: SparkleTick): () => void {
  if (typeof requestAnimationFrame !== "function") return () => {};
  ticks.add(tick);
  if (ticks.size === 1) { lastTick = performance.now(); late = 0; schedule(); listen(true); }
  return () => {
    if (!ticks.delete(tick) || ticks.size) return;
    clearTimeout(timer); timer = undefined;
    if (frame) cancelAnimationFrame(frame);
    frame = 0; listen(false); pressed.clear();
  };
}
