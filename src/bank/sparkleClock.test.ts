import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("sparkle clock", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    vi.resetModules();
  });
  afterEach(() => vi.useRealTimers());

  const ticksIn = async (ms: number, press?: () => void) => {
    const { onSparkleTick } = await import("./sparkleClock");
    let n = 0;
    press?.();
    const stop = onSparkleTick(() => { n++; });
    vi.advanceTimersByTime(ms);
    stop();
    return n;
  };

  it("ticks about 24 times a second just after the pen was used", async () => {
    const n = await ticksIn(1000, () => {
      window.dispatchEvent(Object.assign(new Event("pointerdown"), { pointerId: 1 }));
      window.dispatchEvent(Object.assign(new Event("pointerup"), { pointerId: 1 }));
    });
    expect(n).toBeGreaterThanOrEqual(18);
  });

  it("keeps moving, about 12 times a second, once no pointer has been pressed for 3 s", async () => {
    vi.advanceTimersByTime(5000);
    const n = await ticksIn(1000);
    expect(n).toBeGreaterThanOrEqual(8);
    expect(n).toBeLessThanOrEqual(13);
  });
});
