/**
 * Touch scrolling and pinch zoom in Present (Tim, 30 Nov 2026, on a laptop touch screen). With the pen closed the
 * browser scrolls the booklet under one finger and two fingers pinch to zoom. While the pen draws, the page takes every
 * touch for ink, so two fingers scroll the booklet and pinch to zoom, as in OneNote, and once a stylus is in use (when
 * fingers no longer draw) one finger scrolls too. A touch that lands while the stylus is down or was just used is a palm resting on the screen, and
 * never scrolls the booklet under the pen.
 */
import { useEffect, type RefObject } from "react";
import type { ClaimedPointerEvent } from "../../bank/AnnotationLayer";

/** A touch within this long of the stylus is taken for the hand holding it. */
const PALM_MS = 1500;
/** Momentum: the flick speed is read over the last 100 ms of movement, and the glide loses speed with this time
 *  constant (close to the browser's own touch scrolling), stopping below the minimum speed. */
const FLICK_MS = 80, GLIDE_TAU_MS = 325, GLIDE_MIN = 0.02;

/**
 * Momentum ("inertial") scrolling for the scrolls Present does itself: after a flick the booklet keeps gliding and
 * slows to a stop, as one-finger browser scrolling does. A new touch, stylus or wheel on the booklet stops it, and so does
 * anything else moving the booklet meanwhile (a page jump, a zoom, the scroll bar).
 */
export function makeGlide(el: HTMLElement) {
  let samples: { t: number; dx: number; dy: number }[] = [], frame = 0, zoom = 1;
  const stop = () => { if (frame) cancelAnimationFrame(frame); frame = 0; };
  return {
    stop,
    /** A scroll step the fingers just made, in page pixels. */
    track(t: number, dx: number, dy: number) {
      samples.push({ t, dx, dy });
      // Keep the last few steps however far apart they came (a busy page delivers touches slowly).
      if (samples.length > 6) samples = samples.slice(-6);
    },
    /** The fingers changed the zoom by this ratio during the gesture. */
    zoomed(ratio: number) { zoom *= ratio; },
    /** Forget the movement so far. */
    reset() { samples = []; zoom = 1; },
    /** The fingers lifted at time t: glide if they were still moving. */
    release(t: number) {
      const kept = samples, pinched = Math.abs(Math.log(zoom)) > 0.1;
      samples = []; zoom = 1;
      // A pinch never glides: only a scroll does (fingers moving one at a time nudge the zoom up and back on the way).
      // Fingers held still before lifting do not glide either.
      const lastAt = kept.length ? kept[kept.length - 1].t : -Infinity;
      if (pinched || t - lastAt > FLICK_MS || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Speed over the steps of the last 150 ms of movement: the distance after the first step over the time since it.
      const recent = kept.filter(s => lastAt - s.t <= 150), span = lastAt - recent[0].t;
      if (span < 8) return;
      // Measured up to the lift, so a pause before lifting (when no moves arrive) slows the glide down.
      const elapsed = t - recent[0].t;
      const after = recent.filter(s => s.t > recent[0].t);
      let vx = after.reduce((a, s) => a + s.dx, 0) / elapsed, vy = after.reduce((a, s) => a + s.dy, 0) / elapsed;
      if (Math.hypot(vx, vy) < 0.15) return;
      stop();
      let prev: number | undefined, carry = [0, 0], expect = [el.scrollLeft, el.scrollTop];
      const step = (now: number) => {
        // Something else moved the booklet (a page jump, a zoom, the scroll bar): it wins.
        if (Math.abs(el.scrollLeft - expect[0]) > 2 || Math.abs(el.scrollTop - expect[1]) > 2) { frame = 0; return; }
        const dt = prev === undefined ? 16 : Math.min(50, Math.max(0, now - prev)); prev = now;
        // Whole pixels only, carrying the rest, so a slow end to the glide still moves.
        carry = [carry[0] + vx * dt, carry[1] + vy * dt];
        const dx = Math.trunc(carry[0]), dy = Math.trunc(carry[1]);
        carry = [carry[0] - dx, carry[1] - dy];
        if (dx || dy) el.scrollBy(dx, dy);
        expect = [el.scrollLeft, el.scrollTop];
        const decay = Math.exp(-dt / GLIDE_TAU_MS);
        vx *= decay; vy *= decay;
        // Stop when slow, or when the booklet has reached its edge in the way it is going.
        const atEdgeY = vy < 0 ? el.scrollTop <= 0 : el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        const atEdgeX = vx < 0 ? el.scrollLeft <= 0 : el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
        const stuck = (Math.abs(vy) < GLIDE_MIN || atEdgeY) && (Math.abs(vx) < GLIDE_MIN || atEdgeX);
        frame = Math.hypot(vx, vy) > GLIDE_MIN && !stuck ? requestAnimationFrame(step) : 0;
      };
      frame = requestAnimationFrame(step);
    },
  };
}

export function useTouchScroll(stage: RefObject<HTMLElement | null>, active: boolean, zoomBy: (ratio: number) => void) {
  // With the pen closed one finger scrolls natively; two fingers are taken here, so they pinch to zoom as well as
  // scroll (the page allows only panning, so the browser would never zoom the booklet itself).
  useEffect(() => {
    const el = stage.current;
    if (!el || active) return;
    let last: { x: number; y: number; d: number } | undefined;
    const glide = makeGlide(el);
    // Touches are followed on the element each one landed on: the booklet redraws its pages as it scrolls and zooms,
    // and a touch whose page was replaced keeps sending its moves to the old, detached element, never to the stage.
    const ids = new Set<number>(), targets = new Set<EventTarget>();
    const two = (e: TouchEvent) => {
      const on = [...e.touches].filter(t => ids.has(t.identifier));
      if (on.length < 2) return undefined;
      const [a, b] = on;
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    const move = (e: TouchEvent) => {
      // A move reaches every target its touches landed on; handle it once.
      if (e.currentTarget !== e.target) return;
      const next = two(e);
      // One finger left still moving: no scroll here, but the flick so far is kept for the glide when it lifts.
      if (!next) { last = undefined; return; }
      // Once a one-finger scroll is under way the browser keeps panning and these moves cannot be cancelled; scrolling
      // or zooming here as well would move the booklet twice, so the gesture stays the browser's until the fingers lift.
      if (!e.cancelable) { last = undefined; glide.reset(); return; }
      e.preventDefault();
      if (last) {
        el.scrollBy(last.x - next.x, last.y - next.y);
        glide.track(e.timeStamp, last.x - next.x, last.y - next.y);
        // Zoom only once the fingers have spread or closed by 2%, so a two-finger scroll never nudges the zoom.
        if (last.d > 20 && next.d > 20 && Math.abs(next.d / last.d - 1) < 0.02) { last = { ...next, d: last.d }; return; }
        if (last.d > 20 && next.d > 20) { zoomBy(next.d / last.d); glide.zoomed(next.d / last.d); }
      }
      last = next;
    };
    const unfollow = () => {
      for (const t of targets) {
        t.removeEventListener("touchmove", move as EventListener);
        t.removeEventListener("touchend", end as EventListener); t.removeEventListener("touchcancel", end as EventListener);
      }
      targets.clear(); ids.clear();
    };
    const end = (e: TouchEvent) => {
      if (e.currentTarget !== e.target) return;
      for (const t of e.changedTouches) ids.delete(t.identifier);
      last = two(e);
      // The last finger lifting glides on if the fingers were still moving (they rarely lift at the same moment).
      if (!ids.size) { if (e.type === "touchend") glide.release(e.timeStamp); else glide.reset(); unfollow(); }
    };
    const start = (e: TouchEvent) => {
      if (!ids.size) { glide.stop(); glide.reset(); }
      for (const t of e.changedTouches) {
        ids.add(t.identifier);
        if (t.target && !targets.has(t.target)) {
          targets.add(t.target);
          t.target.addEventListener("touchmove", move as EventListener, { passive: false });
          t.target.addEventListener("touchend", end as EventListener); t.target.addEventListener("touchcancel", end as EventListener);
        }
      }
      last = two(e);
    };
    const wheel = () => glide.stop();
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      glide.stop(); unfollow();
      el.removeEventListener("touchstart", start);
      el.removeEventListener("wheel", wheel);
    };
  }, [stage, active, zoomBy]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !active) return;
    const touches = new Map<number, { x: number; y: number; claimed: boolean; palm: boolean }>();
    let stylusAt = -Infinity, stylusDown = 0, last: { x: number; y: number; d: number; n: number } | undefined;
    const glide = makeGlide(el);
    const now = () => {
      const free = [...touches.values()].filter(t => !t.palm);
      // One finger scrolls only when the page did not take it for ink.
      if (stylusDown || !free.length || (free.length === 1 && free[0].claimed)) return undefined;
      const x = free.reduce((a, t) => a + t.x, 0) / free.length, y = free.reduce((a, t) => a + t.y, 0) / free.length;
      return { x, y, d: free.length > 1 ? Math.hypot(free[0].x - free[1].x, free[0].y - free[1].y) : 0, n: free.length };
    };
    // Bubbling: the ink layer has already said whether it took the touch.
    const down = (e: PointerEvent) => {
      glide.stop(); glide.reset();
      if (e.pointerType === "pen") { stylusDown++; stylusAt = e.timeStamp; last = undefined; return; }
      if (e.pointerType !== "touch") return;
      const palm = stylusDown > 0 || e.timeStamp - stylusAt < PALM_MS;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, claimed: !!(e as ClaimedPointerEvent).qbClaimed, palm });
      last = now();
    };
    const move = (e: PointerEvent) => {
      // A stylus hovering or writing keeps marking touches as palms.
      if (e.pointerType === "pen") { stylusAt = e.timeStamp; return; }
      const t = touches.get(e.pointerId);
      if (!t) return;
      t.x = e.clientX; t.y = e.clientY;
      const next = now();
      if (next && last && next.n === last.n) {
        el.scrollBy(last.x - next.x, last.y - next.y);
        glide.track(e.timeStamp, last.x - next.x, last.y - next.y);
        e.preventDefault();
        if (next.n > 1 && last.d > 20 && next.d > 20 && Math.abs(next.d / last.d - 1) < 0.02) { last = { ...next, d: last.d }; return; }
        if (next.n > 1 && last.d > 20 && next.d > 20) { zoomBy(next.d / last.d); glide.zoomed(next.d / last.d); }
      }
      last = next;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType === "pen") { stylusDown = Math.max(0, stylusDown - 1); stylusAt = e.timeStamp; return; }
      if (!touches.delete(e.pointerId)) return;
      last = now();
      // The last finger lifting glides on if the scroll was still moving; a palm or the stylus touching down meanwhile
      // has already stopped it, and only scroll steps are tracked, so ink never glides.
      if (!touches.size) { if (e.type === "pointerup") glide.release(e.timeStamp); else glide.reset(); }
    };
    const wheel = () => glide.stop();
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      glide.stop();
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    };
  }, [stage, active, zoomBy]);
}

/** What a drag with the Move page tool must leave alone: controls, cards and the pen rail. */
const NOT_THE_PAGE = "button, a, input, select, textarea, label, summary, [role=dialog], .qb-annotate-bar, .qb-grid-card";

/**
 * Move page (Tim, 19 Dec 2026): with the hand tool chosen a mouse drag moves the booklet, as the Question Bank's
 * drag does when zoomed in. Touch already scrolls under the finger, so only a mouse (or a pen used as one) is taken.
 */
export function useMouseGrab(stage: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = stage.current;
    if (!el || !on) return;
    el.classList.add("qb-pannable");
    let from: { id: number; x: number; y: number } | undefined;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0 || (e.target as Element | null)?.closest?.(NOT_THE_PAGE)) return;
      from = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture?.(e.pointerId);
      el.classList.add("qb-grabbing");
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      el.scrollBy(from.x - e.clientX, from.y - e.clientY);
      from = { ...from, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      from = undefined;
      el.classList.remove("qb-grabbing");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.classList.remove("qb-pannable", "qb-grabbing");
    };
  }, [stage, on]);
}
