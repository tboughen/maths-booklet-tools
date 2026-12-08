import { describe, expect, it } from "vitest";
import { canNudge, nudgeRun, type DisplayRun } from "./useDisplayClock";

const at = 1_000_000;
const fresh: DisplayRun = { watch: false, length: 300, banked: 0, since: null };

describe("Display timer ± a minute", () => {
  it("sets a new length on a timer that has not started", () => {
    expect(nudgeRun(fresh, 1, at)).toEqual({ ...fresh, length: 360 });
    expect(nudgeRun(fresh, -1, at)).toEqual({ ...fresh, length: 240 });
  });
  it("changes a running timer in place and keeps it running", () => {
    const running: DisplayRun = { ...fresh, since: at - 100_000 }; // 1:40 gone, 3:20 left
    const more = nudgeRun(running, 1, at);
    expect(more).toEqual({ ...running, length: 360 });
    const less = nudgeRun(running, -1, at);
    expect(less).toEqual({ ...running, length: 240 });
  });
  it("changes a paused timer in place and keeps it paused", () => {
    const paused: DisplayRun = { ...fresh, banked: 100 };
    expect(nudgeRun(paused, 1, at)).toEqual({ ...paused, length: 360 });
  });
  it("never takes the last minute away or goes past an hour to go", () => {
    const nearlyDone: DisplayRun = { ...fresh, since: at - 250_000 }; // 0:50 left
    expect(canNudge(nearlyDone, -1, at)).toBe(false);
    expect(nudgeRun(nearlyDone, -1, at)).toBe(nearlyDone);
    const full: DisplayRun = { ...fresh, length: 3600, since: at - 90_000 };
    expect(canNudge(full, 1, at)).toBe(true);
    expect(canNudge({ ...fresh, length: 3600 }, 1, at)).toBe(false);
    expect(canNudge({ ...fresh, length: 60 }, -1, at)).toBe(false);
  });
  it("gives a run-out timer a new length", () => {
    const over: DisplayRun = { ...fresh, banked: 300 };
    expect(nudgeRun(over, 1, at)).toEqual({ ...fresh, length: 360 });
  });
});
