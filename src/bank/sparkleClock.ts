/**
 * One shared, gentle clock for the sparkle pens' moving glitter (Tim, 1 Dec 2026: the ink lagged on a school laptop).
 * Every page and the tracing paper share this one loop instead of each running its own animations at the screen's
 * full rate. It ticks about 24 times a second while someone is writing, 12 once no pointer has been pressed for 3 s
 * (still moving, just gentler on a slow laptop), and 12 for the rest of the visit when the computer is struggling.
 * It holds still while a pointer is pressed, so drawing and dragging a tool get the whole computer.
 * The glitter carries on from where it stopped, never jumping ahead. It runs whatever the computer's reduced-motion
 * setting (Tim's choice, 1 Dec 2026): the movement is slow drifting and twinkling, never flashing.
 */
export type SparkleTick = (ms: number) => void;

const ticks = new Set<SparkleTick>();
const pressed = new Set<number>();
const FAST = 1000 / 24, SLOW = 1000 / 12, QUIET_AFTER = 3000;
let timer: ReturnType<typeof setTimeout> | undefined, frame = 0, due = 0, lastTick = 0, lastPointer = 0, elapsed = 0, lateRun = 0, step = FAST, struggling = false, listening = false;

/** Milliseconds of glitter movement so far, counting only the time the glitter was moving. */
export const sparkleTime = () => elapsed;

// A timer wakes the loop only when a tick is due, then waits for the next screen frame to paint it. A loop asking for
// every screen frame would keep a slow computer busy even between ticks.
function schedule() {
  const now = performance.now();
  step = struggling || now - lastPointer > QUIET_AFTER ? SLOW : FAST;
  due = now + step;
  timer = setTimeout(() => { timer = undefined; frame = requestAnimationFrame(run); }, step);
}

function run(now: number) {
  frame = 0;
  // Ticks that keep arriving late mean the computer is struggling, so it ticks less for the visit. The wait for a
  // screen frame (up to 33 ms at 30 Hz) is allowed for, and a hidden tab or one long hitch is not counted.
  const late = now - due;
  if (typeof document === "undefined" || !document.hidden) {
    if (late > 250) lateRun = 0; else lateRun = late > 45 ? lateRun + 1 : 0;
    if (lateRun >= 24) struggling = true;
  }
  // A press whose release never arrived (let go outside the window, then only keys used) stops holding after 5 s.
  if (pressed.size && now - lastPointer > 5000) pressed.clear();
  // A long pause (a hidden tab, a busy moment) carries on from where it was.
  if (!pressed.size) { elapsed += Math.min(now - lastTick, 250); for (const tick of ticks) tick(elapsed); }
  lastTick = now;
  schedule();
}

const down = (e: PointerEvent) => { pressed.add(e.pointerId); lastPointer = performance.now(); };
const up = (e: PointerEvent) => { pressed.delete(e.pointerId); };
// A button released outside the window never sends its pointerup; the next move with no button down ends it.
const move = (e: PointerEvent) => {
  // A press cleared after 5 s held still is held again as soon as it moves.
  if (e.buttons) { pressed.add(e.pointerId); lastPointer = performance.now(); } else if (pressed.size) pressed.delete(e.pointerId);
};
const clear = () => pressed.clear();

// Presses are followed from the start, so the first sparkle stroke on a page (whose ink mounts mid-stroke) is held too.
function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pointerdown", down, true); window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true); window.addEventListener("pointermove", move, true);
  window.addEventListener("blur", clear);
}
listen();

/** Runs `tick` with the glitter time on every shared tick until the returned function is called. */
export function onSparkleTick(tick: SparkleTick): () => void {
  if (typeof requestAnimationFrame !== "function") return () => {};
  ticks.add(tick);
  if (ticks.size === 1) { lastTick = performance.now(); lateRun = 0; schedule(); }
  return () => {
    if (!ticks.delete(tick) || ticks.size) return;
    clearTimeout(timer); timer = undefined;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
