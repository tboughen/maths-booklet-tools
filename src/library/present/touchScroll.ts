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

export function useTouchScroll(stage: RefObject<HTMLElement | null>, active: boolean, zoomBy: (ratio: number) => void) {
  // With the pen closed one finger scrolls natively; two fingers are taken here, so they pinch to zoom as well as
  // scroll (the page allows only panning, so the browser would never zoom the booklet itself).
  useEffect(() => {
    const el = stage.current;
    if (!el || active) return;
    let last: { x: number; y: number; d: number } | undefined;
    const two = (e: TouchEvent) => {
      // Only fingers on the booklet: a finger resting on the header or controls is not half of a pinch.
      if (e.targetTouches.length < 2) return undefined;
      const [a, b] = [e.targetTouches[0], e.targetTouches[1]];
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    const start = (e: TouchEvent) => { last = two(e); };
    const move = (e: TouchEvent) => {
      const next = two(e);
      if (!next) { last = undefined; return; }
      // Once a one-finger scroll is under way the browser keeps panning and these moves cannot be cancelled; scrolling
      // or zooming here as well would move the booklet twice, so the gesture stays the browser's until the fingers lift.
      if (!e.cancelable) { last = undefined; return; }
      e.preventDefault();
      if (last) {
        el.scrollBy(last.x - next.x, last.y - next.y);
        if (last.d > 20 && next.d > 20) zoomBy(next.d / last.d);
      }
      last = next;
    };
    const end = (e: TouchEvent) => { last = two(e); };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end);
    };
  }, [stage, active, zoomBy]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !active) return;
    const touches = new Map<number, { x: number; y: number; claimed: boolean; palm: boolean }>();
    let stylusAt = -Infinity, stylusDown = 0, last: { x: number; y: number; d: number; n: number } | undefined;
    const now = () => {
      const free = [...touches.values()].filter(t => !t.palm);
      // One finger scrolls only when the page did not take it for ink.
      if (stylusDown || !free.length || (free.length === 1 && free[0].claimed)) return undefined;
      const x = free.reduce((a, t) => a + t.x, 0) / free.length, y = free.reduce((a, t) => a + t.y, 0) / free.length;
      return { x, y, d: free.length > 1 ? Math.hypot(free[0].x - free[1].x, free[0].y - free[1].y) : 0, n: free.length };
    };
    // Bubbling: the ink layer has already said whether it took the touch.
    const down = (e: PointerEvent) => {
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
        if (next.n > 1 && last.d > 20 && next.d > 20) zoomBy(next.d / last.d);
        e.preventDefault();
      }
      last = next;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType === "pen") { stylusDown = Math.max(0, stylusDown - 1); stylusAt = e.timeStamp; return; }
      if (touches.delete(e.pointerId)) last = now();
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    };
  }, [stage, active, zoomBy]);
}
