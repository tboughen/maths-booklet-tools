import { describe, expect, it } from "vitest";
import { createPenRecorder, positionAt, quantile } from "./penLatency";

const ev = (t: number, x = 0, y = 0) => ({ timeStamp: t, clientX: x, clientY: y }) as PointerEvent;

describe("pen latency recorder", () => {
  it("times each pen event to the drawing and to the next frame", () => {
    let clock = 0;
    const r = createPenRecorder(() => clock);
    // Frames before the pen comes down set the refresh interval (16 ms here) but are not drawing gaps.
    for (const t of [-48, -32, -16, 0]) { clock = t; r.frame(); }
    clock = 16; r.probe.moved(ev(10, 0, 0), [ev(5, 0, 0), ev(10, 10, 0)], [ev(18, 26, 0)]);
    clock = 20; r.probe.drawn();
    clock = 16; r.frame();
    clock = 32; r.frame();
    clock = 40; r.probe.moved(ev(38, 38, 0), [ev(26, 26, 0), ev(38, 38, 0)], []);
    clock = 44; r.probe.drawn();
    clock = 80; r.frame(); // gap 48: two refreshes missed
    r.probe.lifted();
    const s = r.summary();
    expect(s.events).toBe(2);
    expect(s.strokes).toBe(1);
    expect(s.readingsPerEvent).toBe(2);
    expect(s.inputToDrawn.median).toBe(8); // (10 and 6)
    expect(s.inputToFrame.max).toBe(42);
    expect(s.frames.interval).toBe(16);
    expect(s.frames.slow).toBe(1); // the 48 ms gap
    expect(s.frames.slowShare).toBe(0.333);
    // The guess at t = 18 said x = 26; the pen was at x = 18 then.
    expect(s.prediction.guesses).toBe(1);
    expect(s.prediction.lead).toBe(8);
    expect(s.prediction.error.median).toBe(8);
  });

  it("leaves out events not drawn before the lift, and pauses between strokes", () => {
    let clock = 0;
    const r = createPenRecorder(() => clock);
    r.probe.moved(ev(0), [ev(0)], []); r.probe.moved(ev(100), [ev(100)], []);
    r.probe.drawn(); r.frame();
    r.probe.moved(ev(110), [ev(110)], []); // never drawn before the pen lifts
    r.probe.lifted();
    clock = 1000;
    r.probe.moved(ev(1000), [ev(1000)], []); r.probe.moved(ev(1100), [ev(1100)], []);
    r.probe.drawn(); r.frame(); r.probe.lifted();
    const s = r.summary();
    expect(s.inputToFrame.max).toBe(0); // the undrawn event at t = 110 would show 890 ms if it waited for stroke two
    expect(s.eventsPerSecond).toBe(23.8); // 5 events in 0.11 s + 0.1 s of drawing
  });

  it("starts again on reset", () => {
    const r = createPenRecorder(() => 0);
    r.probe.moved(ev(1), [ev(1)], []);
    r.reset();
    expect(r.summary().events).toBe(0);
  });

  it("interpolates the pen position and quantiles", () => {
    const readings = [{ t: 0, x: 0, y: 0 }, { t: 10, x: 10, y: 20 }];
    expect(positionAt(readings, 5)).toEqual({ x: 5, y: 10 });
    expect(positionAt(readings, 11)).toBeUndefined();
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([], 0.5)).toBe(0);
  });
});
